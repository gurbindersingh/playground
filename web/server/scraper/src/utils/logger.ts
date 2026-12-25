const levels = {
  DEBUG: 10,
  INFO: 20,
  WARNING: 30,
  ERROR: 40,
  CRITICAL: 50,
} as const;

type LogLevel = keyof typeof levels;

const requestedLevel = process.env.LOG_LEVEL?.toUpperCase() ?? "INFO";
const configuredLevel: LogLevel = requestedLevel === "WARN"
  ? "WARNING"
  : requestedLevel in levels
  ? requestedLevel as LogLevel
  : "INFO";

function formatLog(level: LogLevel, name: string, message: string) {
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return `[${date} ${time}] ${level.padEnd(8)} ${name.padEnd(15)} ${message}`;
}

export function getLogger(name: string) {
  function write(level: LogLevel, message: string) {
    if (levels[level] < levels[configuredLevel]) return;

    const formatted = formatLog(level, name, message);
    if (level === "ERROR" || level === "CRITICAL") {
      console.error(formatted);
    } else if (level === "WARNING") {
      console.warn(formatted);
    } else {
      console.log(formatted);
    }
  }

  return {
    debug: (message: string) => write("DEBUG", message),
    info: (message: string) => write("INFO", message),
    warn: (message: string) => write("WARNING", message),
    error: (message: string) => write("ERROR", message),
  };
}
