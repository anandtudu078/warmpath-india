export type AuthDatabaseWarning = (message: string) => void;

export async function withAuthDatabaseFallback<T>(
  operation: () => Promise<T>,
  label: string,
  warn: AuthDatabaseWarning = (message) => console.warn(message),
): Promise<T | undefined> {
  try {
    return await operation();
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? ` (${error.code})`
      : "";
    warn(`[auth] ${label} failed${code}; continuing without database-backed auth data.`);
    return undefined;
  }
}