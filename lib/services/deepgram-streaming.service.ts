import type { ApiResponse, StreamingTokenData } from "@/types/api";
import type { LanguageMode } from "@/types/practice-ui";

export type DeepgramStreamingState =
  | "idle"
  | "connecting"
  | "live"
  | "reconnecting"
  | "disconnected"
  | "error";

export type DeepgramStreamingErrorCode =
  | "TOKEN_FETCH_FAILED"
  | "TOKEN_EXPIRED"
  | "AUTH_FAILED"
  | "CONNECTION_TIMEOUT"
  | "CONNECTION_FAILED"
  | "UNEXPECTED_CLOSE"
  | "WEBSOCKET_UNSUPPORTED";

export interface DeepgramStreamingError {
  code: DeepgramStreamingErrorCode;
  message: string;
  recoverable: boolean;
}

export interface DeepgramStreamingWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
}

export interface DeepgramPartialTranscriptEvent {
  transcript: string;
  speechFinal: boolean;
}

export interface DeepgramFinalTranscriptEvent {
  segment: string;
  fullTranscript: string;
  speechFinal: boolean;
  words: DeepgramStreamingWord[];
}

export type DeepgramAudioChunk = Blob | ArrayBuffer | ArrayBufferView;

export interface WebSocketLike {
  readonly readyState: number;
  onopen: ((event: Event) => void) | null;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onclose: ((event: CloseEvent) => void) | null;
  send(data: string | Blob | ArrayBuffer | ArrayBufferView): void;
  close(code?: number, reason?: string): void;
}

export type WebSocketConstructorLike = new (
  url: string,
  protocols?: string | string[],
) => WebSocketLike;

export interface DeepgramStreamingDependencies {
  fetchImpl?: typeof fetch;
  WebSocketImpl?: WebSocketConstructorLike;
  now?: () => number;
  connectionTimeoutMs?: number;
  tokenEndpoint?: string;
  maxReconnectAttempts?: number;
  reconnectBaseDelayMs?: number;
}

export interface DeepgramStreamingClientOptions {
  languageMode: LanguageMode;
  onStateChange?: (state: DeepgramStreamingState, detail?: string) => void;
  onPartialTranscript?: (event: DeepgramPartialTranscriptEvent) => void;
  onFinalTranscript?: (event: DeepgramFinalTranscriptEvent) => void;
  onError?: (error: DeepgramStreamingError) => void;
  deps?: DeepgramStreamingDependencies;
}

const WS_OPEN = 1;
const DEFAULT_CONNECTION_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_RECONNECT_ATTEMPTS = 2;
const DEFAULT_RECONNECT_BASE_DELAY_MS = 800;
const TOKEN_EXPIRY_BUFFER_MS = 4_000;
const MAX_PENDING_CHUNKS = 12;

const AUTH_CLOSE_CODES = new Set([1008, 4001, 4003]);

export function buildDeepgramWebSocketUrl(
  config: StreamingTokenData["streaming"],
): string {
  const url = new URL(config.websocketUrl);
  url.searchParams.set("model", config.model);
  url.searchParams.set("language", config.language);
  if (config.languageHints && config.languageHints.length > 0) {
    for (const hint of config.languageHints) {
      url.searchParams.append("language_hint", hint);
    }
  }
  url.searchParams.set("interim_results", String(config.interimResults));
  url.searchParams.set("smart_format", String(config.smartFormat));
  url.searchParams.set("punctuate", String(config.punctuate));
  url.searchParams.set("endpointing", String(config.endpointingMs));
  return url.toString();
}

export class DeepgramStreamingClient {
  private readonly options: DeepgramStreamingClientOptions;
  private readonly fetchImpl: typeof fetch;
  private readonly WebSocketImpl: WebSocketConstructorLike | undefined;
  private readonly now: () => number;
  private readonly connectionTimeoutMs: number;
  private readonly tokenEndpoint: string;
  private readonly maxReconnectAttempts: number;
  private readonly reconnectBaseDelayMs: number;

  private state: DeepgramStreamingState = "idle";
  private ws: WebSocketLike | null = null;
  private tokenData: StreamingTokenData | null = null;
  private tokenExpiresAtMs = 0;

  private pendingChunks: DeepgramAudioChunk[] = [];
  private finalSegments: string[] = [];

  private isDisposed = false;
  private isClosingManually = false;
  private reconnectAttempts = 0;
  private hasRetriedAuth = false;

  private connectTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private tokenAbortController: AbortController | null = null;

  constructor(options: DeepgramStreamingClientOptions) {
    this.options = options;
    this.fetchImpl = options.deps?.fetchImpl ?? ((...args) => fetch(...args));
    this.WebSocketImpl =
      options.deps?.WebSocketImpl ??
      (typeof WebSocket !== "undefined"
        ? (WebSocket as unknown as WebSocketConstructorLike)
        : undefined);
    this.now = options.deps?.now ?? Date.now;
    this.connectionTimeoutMs =
      options.deps?.connectionTimeoutMs ?? DEFAULT_CONNECTION_TIMEOUT_MS;
    this.tokenEndpoint =
      options.deps?.tokenEndpoint ?? "/api/transcription/token";
    this.maxReconnectAttempts =
      options.deps?.maxReconnectAttempts ?? DEFAULT_MAX_RECONNECT_ATTEMPTS;
    this.reconnectBaseDelayMs =
      options.deps?.reconnectBaseDelayMs ?? DEFAULT_RECONNECT_BASE_DELAY_MS;
  }

  public getState(): DeepgramStreamingState {
    return this.state;
  }

  public getFullTranscript(): string {
    return this.finalSegments.join(" ").trim();
  }

  public async start(): Promise<void> {
    if (this.isDisposed) {
      return;
    }

    if (!this.WebSocketImpl) {
      this.transitionToError({
        code: "WEBSOCKET_UNSUPPORTED",
        message: "Live streaming is not supported in this browser.",
        recoverable: false,
      });
      return;
    }

    if (
      this.state === "connecting" ||
      this.state === "live" ||
      this.state === "reconnecting"
    ) {
      return;
    }

    this.isClosingManually = false;
    this.reconnectAttempts = 0;
    this.hasRetriedAuth = false;
    this.finalSegments = [];
    this.pendingChunks = [];

    this.setState("connecting");
    await this.connectWithFreshOrValidToken();
  }

  public sendAudio(chunk: DeepgramAudioChunk): void {
    if (this.isDisposed || this.isClosingManually) {
      return;
    }

    if (this.state === "live" && this.ws && this.ws.readyState === WS_OPEN) {
      try {
        this.ws.send(chunk);
      } catch {
        // Ignore transient send failures; onclose/onerror handles recovery.
      }
      return;
    }

    if (this.state === "connecting" || this.state === "reconnecting") {
      if (this.pendingChunks.length >= MAX_PENDING_CHUNKS) {
        this.pendingChunks.shift();
      }
      this.pendingChunks.push(chunk);
    }
  }

  public stop(): void {
    if (this.isDisposed || this.state === "idle" || this.state === "disconnected") {
      return;
    }

    this.isClosingManually = true;
    this.clearTimers();
    this.abortTokenFetch();
    this.pendingChunks = [];

    const socket = this.ws;
    this.ws = null;

    if (socket) {
      this.detachSocketListeners(socket);
      try {
        if (socket.readyState === WS_OPEN) {
          socket.send(JSON.stringify({ type: "CloseStream" }));
        }
        socket.close(1000, "Recording stopped");
      } catch {
        // Ignore close errors during teardown
      }
    }

    this.setState("disconnected");
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.stop();
    this.isDisposed = true;
    this.tokenData = null;
    this.finalSegments = [];
  }

  private setState(next: DeepgramStreamingState, detail?: string): void {
    if (this.state === next && !detail) {
      return;
    }
    this.state = next;
    this.options.onStateChange?.(next, detail);
  }

  private clearTimers(): void {
    if (this.connectTimeoutId !== null) {
      clearTimeout(this.connectTimeoutId);
      this.connectTimeoutId = null;
    }
    if (this.reconnectTimeoutId !== null) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }
  }

  private abortTokenFetch(): void {
    if (this.tokenAbortController) {
      this.tokenAbortController.abort();
      this.tokenAbortController = null;
    }
  }

  private isTokenValid(): boolean {
    if (!this.tokenData) return false;
    return this.now() + TOKEN_EXPIRY_BUFFER_MS < this.tokenExpiresAtMs;
  }

  private async fetchToken(): Promise<StreamingTokenData> {
    this.abortTokenFetch();
    const controller = new AbortController();
    this.tokenAbortController = controller;

    const timeoutId = setTimeout(
      () => controller.abort(),
      this.connectionTimeoutMs,
    );

    try {
      const response = await this.fetchImpl(this.tokenEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageMode: this.options.languageMode }),
        signal: controller.signal,
      });

      const payload = (await response
        .json()
        .catch(() => null)) as ApiResponse<StreamingTokenData> | null;

      if (!response.ok || !payload || !payload.success) {
        const message =
          payload && !payload.success && payload.error?.message
            ? payload.error.message
            : "Unable to authorize live transcription.";
        throw new Error(message);
      }

      if (!payload.data?.accessToken || !payload.data?.streaming?.websocketUrl) {
        throw new Error("Incomplete streaming credentials returned by server.");
      }

      const parsedExpiresAt = Date.parse(payload.data.expiresAt);
      const fallbackExpiresAt =
        this.now() + Math.max(5, payload.data.expiresInSeconds) * 1000;
      this.tokenExpiresAtMs = Number.isFinite(parsedExpiresAt)
        ? parsedExpiresAt
        : fallbackExpiresAt;
      this.tokenData = payload.data;

      return payload.data;
    } finally {
      clearTimeout(timeoutId);
      if (this.tokenAbortController === controller) {
        this.tokenAbortController = null;
      }
    }
  }

  private async connectWithFreshOrValidToken(): Promise<void> {
    if (this.isDisposed || this.isClosingManually || !this.WebSocketImpl) {
      return;
    }

    let token: StreamingTokenData;
    try {
      token = this.isTokenValid() && this.tokenData
        ? this.tokenData
        : await this.fetchToken();
    } catch (error) {
      if (this.isDisposed || this.isClosingManually) {
        return;
      }
      const message =
        error instanceof Error
          ? error.message
          : "Unable to initialize live transcription.";
      this.transitionToError({
        code: "TOKEN_FETCH_FAILED",
        message,
        recoverable: true,
      });
      return;
    }

    if (this.isDisposed || this.isClosingManually) {
      return;
    }

    if (!this.isTokenValid()) {
      this.tokenData = null;
      this.transitionToError({
        code: "TOKEN_EXPIRED",
        message: "Live transcription token expired before connecting.",
        recoverable: true,
      });
      return;
    }

    const wsUrl = buildDeepgramWebSocketUrl(token.streaming);
    let socket: WebSocketLike;
    try {
      socket = new this.WebSocketImpl(wsUrl, ["bearer", token.accessToken]);
    } catch {
      this.transitionToError({
        code: "CONNECTION_FAILED",
        message: "Could not open live transcription WebSocket.",
        recoverable: true,
      });
      return;
    }

    this.ws = socket;
    this.attachSocketListeners(socket);

    this.clearConnectTimeout();
    this.connectTimeoutId = setTimeout(() => {
      if (this.isDisposed || this.isClosingManually || this.ws !== socket) {
        return;
      }
      this.detachSocketListeners(socket);
      this.ws = null;
      try {
        socket.close(4000, "Connection timeout");
      } catch {
        // Ignore close errors
      }
      this.handleUnexpectedDisconnect("CONNECTION_TIMEOUT", "Live connection timed out.");
    }, this.connectionTimeoutMs);
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutId !== null) {
      clearTimeout(this.connectTimeoutId);
      this.connectTimeoutId = null;
    }
  }

  private attachSocketListeners(socket: WebSocketLike): void {
    socket.onopen = () => {
      if (this.isDisposed || this.isClosingManually || this.ws !== socket) {
        return;
      }
      this.clearConnectTimeout();
      this.reconnectAttempts = 0;
      this.setState("live");

      const queued = this.pendingChunks;
      this.pendingChunks = [];
      for (const chunk of queued) {
        if (socket.readyState !== WS_OPEN) break;
        try {
          socket.send(chunk);
        } catch {
          break;
        }
      }
    };

    socket.onmessage = (event: MessageEvent) => {
      if (this.isDisposed || this.isClosingManually || this.ws !== socket) {
        return;
      }
      this.handleMessage(event.data);
    };

    socket.onerror = () => {
      // Browsers always follow onerror with onclose; let onclose manage state/retries.
    };

    socket.onclose = (event: CloseEvent) => {
      if (this.ws !== socket) {
        return;
      }
      this.clearConnectTimeout();
      this.detachSocketListeners(socket);
      this.ws = null;

      if (this.isDisposed || this.isClosingManually) {
        this.setState("disconnected");
        return;
      }

      const closeCode = typeof event?.code === "number" ? event.code : 1006;
      if (typeof console !== "undefined" && typeof console.warn === "function") {
        console.warn("[SpeakWellAI] Deepgram streaming WebSocket closed", {
          code: closeCode,
          reason: event?.reason || undefined,
        });
      }
      if (AUTH_CLOSE_CODES.has(closeCode)) {
        this.tokenData = null;
        if (!this.hasRetriedAuth) {
          this.hasRetriedAuth = true;
          this.setState("reconnecting", "Refreshing streaming authorization...");
          void this.connectWithFreshOrValidToken();
          return;
        }
        this.transitionToError({
          code: "AUTH_FAILED",
          message: "Live transcription authorization failed.",
          recoverable: false,
        });
        return;
      }

      this.handleUnexpectedDisconnect(
        "UNEXPECTED_CLOSE",
        "Live transcription connection closed unexpectedly.",
      );
    };
  }

  private detachSocketListeners(socket: WebSocketLike): void {
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
  }

  private handleMessage(rawData: unknown): void {
    if (typeof rawData !== "string") {
      return;
    }

    let parsed: {
      type?: string;
      is_final?: boolean;
      speech_final?: boolean;
      channel?: {
        alternatives?: Array<{
          transcript?: string;
          words?: Array<{
            word?: string;
            punctuated_word?: string;
            start?: number;
            end?: number;
            confidence?: number;
          }>;
        }>;
      };
    };

    try {
      parsed = JSON.parse(rawData) as typeof parsed;
    } catch {
      return;
    }

    if (parsed.type && parsed.type !== "Results") {
      return;
    }

    const alternative = parsed.channel?.alternatives?.[0];
    const transcript = alternative?.transcript?.trim() ?? "";
    const speechFinal = Boolean(parsed.speech_final);

    if (parsed.is_final) {
      if (transcript.length > 0) {
        const words: DeepgramStreamingWord[] = Array.isArray(alternative?.words)
          ? alternative.words
              .filter(
                (w): w is {
                  word?: string;
                  punctuated_word?: string;
                  start: number;
                  end: number;
                  confidence?: number;
                } =>
                  typeof w === "object" &&
                  w !== null &&
                  typeof w.start === "number" &&
                  Number.isFinite(w.start) &&
                  typeof w.end === "number" &&
                  Number.isFinite(w.end),
              )
              .map((w) => ({
                word: String(w.word ?? w.punctuated_word ?? "").trim(),
                start: w.start,
                end: w.end,
                confidence: typeof w.confidence === "number" ? w.confidence : 0,
              }))
              .filter((w) => w.word.length > 0)
          : [];

        this.finalSegments.push(transcript);
        this.options.onFinalTranscript?.({
          segment: transcript,
          fullTranscript: this.finalSegments.join(" "),
          speechFinal,
          words,
        });
      } else {
        this.options.onPartialTranscript?.({
          transcript: "",
          speechFinal,
        });
      }
      return;
    }

    this.options.onPartialTranscript?.({
      transcript,
      speechFinal,
    });
  }

  private handleUnexpectedDisconnect(
    errorCode: DeepgramStreamingErrorCode,
    message: string,
  ): void {
    // Never replay stale chunks after a dropped connection.
    this.pendingChunks = [];

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.transitionToError({
        code: errorCode,
        message,
        recoverable: true,
      });
      return;
    }

    this.reconnectAttempts += 1;
    const delayMs =
      this.reconnectBaseDelayMs * Math.pow(2, this.reconnectAttempts - 1);

    this.setState("reconnecting", `Reconnecting (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
    this.reconnectTimeoutId = setTimeout(() => {
      this.reconnectTimeoutId = null;
      if (this.isDisposed || this.isClosingManually) {
        return;
      }
      void this.connectWithFreshOrValidToken();
    }, delayMs);
  }

  private transitionToError(error: DeepgramStreamingError): void {
    this.clearTimers();
    this.pendingChunks = [];
    this.setState("error", error.message);
    this.options.onError?.(error);
  }
}
