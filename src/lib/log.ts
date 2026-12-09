type Level = "info" | "warn" | "error";

/**
 * Structured logging: one JSON object per line on stdout/stderr, ready for any log collector
 * (Docker, CloudWatch, Loki, Datadog). Internal details belong here, never in API responses.
 */
export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
