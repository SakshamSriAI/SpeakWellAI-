import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DeepgramStreamingClient,
  type DeepgramStreamingError,
  type DeepgramStreamingState,
  type WebSocketLike,
} from "@/lib/services/deepgram-streaming.service";

class MockWebSocket implements WebSocketLike {
  public static instances: MockWebSocket[] = [];
  public readyState = 0; // CONNECTING
  public onopen: ((event: Event) => void) | null = null;
  public onmessage: ((event: MessageEvent) => void) | null = null;
  public onerror: ((event: Event) => void) | null = null;
  public onclose: ((event: CloseEvent) => void) | null = null;
  public sentPayloads: Array<string | Blob | ArrayBuffer | ArrayBufferView> = [];
  public closedWith: { code?: number; reason?: string } | null = null;

  constructor(
    public readonly url: string,
    public readonly protocols?: string | string[],
  ) {
    MockWebSocket.instances.push(this);
  }

  send(data: string | Blob | ArrayBuffer | ArrayBufferView): void {
    this.sentPayloads.push(data);
  }

  close(code?: number, reason?: string): void {
    this.readyState = 3;
    this.closedWith = { code, reason };
  }

  triggerOpen(): void {
    this.readyState = 1;
    this.onopen?.(new Event("open"));
  }

  triggerMessage(payload: unknown): void {
    this.onmessage?.({
      data: typeof payload === "string" ? payload : JSON.stringify(payload),
    } as MessageEvent);
  }

  triggerClose(code = 1006, reason = ""): void {
    this.readyState = 3;
    this.onclose?.({ code, reason } as CloseEvent);
  }
}

function makeTokenFetch(options?: {
  ok?: boolean;
  expiresInSeconds?: number;
  expiresAt?: string;
  tokenPrefix?: string;
}) {
  let count = 0;
  return vi.fn(async () => {
    count += 1;
    if (options?.ok === false) {
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: "TRANSCRIPTION_UNAVAILABLE", message: "Token denied" },
        }),
        { status: 502, headers: { "Content-Type": "application/json" } },
      );
    }

    const expiresInSeconds = options?.expiresInSeconds ?? 30;
    const expiresAt =
      options?.expiresAt ??
      new Date(Date.now() + expiresInSeconds * 1000).toISOString();

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          accessToken: `${options?.tokenPrefix ?? "jwt"}-${count}`,
          expiresInSeconds,
          expiresAt,
          streaming: {
            websocketUrl: "wss://api.deepgram.com/v1/listen",
            model: "nova-3",
            language: "en-IN",
            interimResults: true,
            smartFormat: true,
            punctuate: true,
            endpointingMs: 300,
          },
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
}

describe("DeepgramStreamingClient", () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("connects with temporary token sub-protocol, flushes queued chunks, and emits partial & final transcripts", async () => {
    const states: DeepgramStreamingState[] = [];
    const partials: string[] = [];
    const finals: Array<{
      segment: string;
      fullTranscript: string;
      wordCount: number;
    }> = [];

    const client = new DeepgramStreamingClient({
      languageMode: "en-IN",
      onStateChange: (s) => states.push(s),
      onPartialTranscript: (e) => partials.push(e.transcript),
      onFinalTranscript: (e) =>
        finals.push({
          segment: e.segment,
          fullTranscript: e.fullTranscript,
          wordCount: e.words.length,
        }),
      deps: {
        fetchImpl: makeTokenFetch() as unknown as typeof fetch,
        WebSocketImpl: MockWebSocket,
      },
    });

    await client.start();
    expect(states).toEqual(["connecting"]);
    expect(MockWebSocket.instances).toHaveLength(1);
    const ws = MockWebSocket.instances[0];
    expect(ws.protocols).toEqual(["bearer", "jwt-1"]);
    expect(ws.url).toContain("model=nova-3");
    expect(ws.url).toContain("language=en-IN");

    // Queue a chunk while connecting
    const chunk1 = new Uint8Array([1, 2, 3]);
    client.sendAudio(chunk1);
    expect(ws.sentPayloads).toHaveLength(0);

    ws.triggerOpen();
    expect(states).toEqual(["connecting", "live"]);
    expect(ws.sentPayloads).toEqual([chunk1]);

    // Send live chunk
    const chunk2 = new Uint8Array([4, 5, 6]);
    client.sendAudio(chunk2);
    expect(ws.sentPayloads).toEqual([chunk1, chunk2]);

    // Partial & final transcript events
    ws.triggerMessage({
      type: "Results",
      is_final: false,
      channel: { alternatives: [{ transcript: "Hello world" }] },
    });
    ws.triggerMessage({
      type: "Results",
      is_final: true,
      speech_final: true,
      channel: {
        alternatives: [
          {
            transcript: "Hello world.",
            words: [
              { word: "hello", start: 0.2, end: 0.5, confidence: 0.98 },
              { word: "world", start: 0.6, end: 0.9, confidence: 0.97 },
            ],
          },
        ],
      },
    });
    ws.triggerMessage({
      type: "Results",
      is_final: true,
      speech_final: true,
      channel: { alternatives: [{ transcript: "How are you?" }] },
    });

    expect(partials).toEqual(["Hello world"]);
    expect(finals).toEqual([
      { segment: "Hello world.", fullTranscript: "Hello world.", wordCount: 2 },
      {
        segment: "How are you?",
        fullTranscript: "Hello world. How are you?",
        wordCount: 0,
      },
    ]);

    client.stop();
    expect(ws.sentPayloads[2]).toBe(JSON.stringify({ type: "CloseStream" }));
    expect(ws.closedWith?.code).toBe(1000);
    expect(ws.onmessage).toBeNull();
    expect(ws.onclose).toBeNull();
    expect(client.getState()).toBe("disconnected");
  });

  it("handles token fetch failure without crashing", async () => {
    const errors: DeepgramStreamingError[] = [];
    const client = new DeepgramStreamingClient({
      languageMode: "en-IN",
      onError: (err) => errors.push(err),
      deps: {
        fetchImpl: makeTokenFetch({ ok: false }) as unknown as typeof fetch,
        WebSocketImpl: MockWebSocket,
      },
    });

    await client.start();
    expect(client.getState()).toBe("error");
    expect(errors[0]?.code).toBe("TOKEN_FETCH_FAILED");
    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it("handles expired tokens before connecting", async () => {
    const errors: DeepgramStreamingError[] = [];
    const nowMs = Date.now();
    const client = new DeepgramStreamingClient({
      languageMode: "en-IN",
      onError: (err) => errors.push(err),
      deps: {
        fetchImpl: makeTokenFetch({
          expiresAt: new Date(nowMs - 5000).toISOString(),
        }) as unknown as typeof fetch,
        WebSocketImpl: MockWebSocket,
        now: () => nowMs,
      },
    });

    await client.start();
    expect(client.getState()).toBe("error");
    expect(errors[0]?.code).toBe("TOKEN_EXPIRED");
  });

  it("handles auth close codes by refreshing token once and failing on repeated auth error", async () => {
    const errors: DeepgramStreamingError[] = [];
    const fetchMock = makeTokenFetch();
    const client = new DeepgramStreamingClient({
      languageMode: "en-IN",
      onError: (err) => errors.push(err),
      deps: {
        fetchImpl: fetchMock as unknown as typeof fetch,
        WebSocketImpl: MockWebSocket,
      },
    });

    await client.start();
    MockWebSocket.instances[0].triggerClose(4001, "Invalid token");
    await vi.advanceTimersByTimeAsync(10);

    expect(MockWebSocket.instances).toHaveLength(2);
    expect(MockWebSocket.instances[1].protocols).toEqual(["bearer", "jwt-2"]);

    MockWebSocket.instances[1].triggerClose(4001, "Invalid token");
    expect(client.getState()).toBe("error");
    expect(errors[0]?.code).toBe("AUTH_FAILED");
  });

  it("bounds reconnection attempts on unexpected disconnect and clears stale chunks", async () => {
    const errors: DeepgramStreamingError[] = [];
    const client = new DeepgramStreamingClient({
      languageMode: "en-IN",
      onError: (err) => errors.push(err),
      deps: {
        fetchImpl: makeTokenFetch() as unknown as typeof fetch,
        WebSocketImpl: MockWebSocket,
        maxReconnectAttempts: 1,
        reconnectBaseDelayMs: 500,
      },
    });

    await client.start();
    client.sendAudio(new Uint8Array([9, 9]));
    MockWebSocket.instances[0].triggerClose(1006, "Dropped");
    expect(client.getState()).toBe("reconnecting");

    await vi.advanceTimersByTimeAsync(500);
    expect(MockWebSocket.instances).toHaveLength(2);
    // Stale chunk from before disconnect must NOT be replayed even if reconnect fails
    expect(MockWebSocket.instances[1].sentPayloads).toHaveLength(0);

    MockWebSocket.instances[1].triggerClose(1006, "Dropped again");
    expect(client.getState()).toBe("error");
    expect(errors[0]?.code).toBe("UNEXPECTED_CLOSE");
  });
});
