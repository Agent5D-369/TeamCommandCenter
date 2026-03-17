type LogLevel = "info" | "warn" | "error";

export function logEvent(
  level: LogLevel,
  scope: string,
  message: string,
  metadata: Record<string, unknown> = {}
) {
  console[level](
    JSON.stringify({
      level,
      scope,
      message,
      metadata,
      timestamp: new Date().toISOString()
    })
  );
}
