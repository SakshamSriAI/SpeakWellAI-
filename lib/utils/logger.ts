import "server-only";

export type LogLevel = "debug" | "info" | "warn" | "error";

const SENSITIVE_KEY_PATTERN =
  /token|secret|password|authorization|cookie|set-cookie|api[-_]?key|service[-_]?role|credential|jwt/i;

const JWT_LIKE_PATTERN = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const BEARER_PATTERN = /^Bearer\s+.+$/i;

function sanitizeString(value: string): string {
  if (JWT_LIKE_PATTERN.test(value) || BEARER_PATTERN.test(value)) {
    return "[REDACTED]";
  }
  return value;
}

export function serializeErrorForLog(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) {
    return { message: typeof error === "string" ? sanitizeString(error) : "Non-Error thrown" };
  }

  const record: Record<string, unknown> = {
    name: error.name,
    message: sanitizeString(error.message),
  };

  if ("code" in error && (typeof error.code === "string" || typeof error.code === "number")) {
    record.code = error.code;
  }

  if ("status" in error && typeof error.status === "number") {
    record.status = error.status;
  }

  if ("statusCode" in error && typeof error.statusCode === "number") {
    record.statusCode = error.statusCode;
  }

  return record;
}

export function redactSensitiveData(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return sanitizeString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value instanceof Error) {
    return serializeErrorForLog(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) {
      return "[Circular]";
    }
    seen.add(value);

    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        output[key] = "[REDACTED]";
      } else {
        output[key] = redactSensitiveData(entry, seen);
      }
    }
    return output;
  }

  return String(value);
}

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: redactSensitiveData(meta) } : {}),
  };

  const line = JSON.stringify(payload);

  switch (level) {
    case "debug":
      if (process.env.NODE_ENV !== "production") {
        console.debug(line);
      }
      break;
    case "info":
      console.info(line);
      break;
    case "warn":
      console.warn(line);
      break;
    case "error":
      console.error(line);
      break;
  }
}

export const logger = {
  debug: (message: string, meta?: Record<string, unknown>) => writeLog("debug", message, meta),
  info: (message: string, meta?: Record<string, unknown>) => writeLog("info", message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog("warn", message, meta),
  error: (message: string, meta?: Record<string, unknown>) => writeLog("error", message, meta),
};
