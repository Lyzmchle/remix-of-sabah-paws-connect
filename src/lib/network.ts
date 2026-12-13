// A dropped or blocked connection shows up as "Failed to fetch" (Chrome), "Load failed" (Safari)
// or "NetworkError" (Firefox). These are worth retrying and deserve a plain-language message.

export const OFFLINE_MESSAGE =
  "We can't reach PetConnect right now. Check your internet connection and try again.";

export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === "AuthRetryableFetchError") return true;
  return typeof message === "string" && /failed to fetch|load failed|networkerror|network request failed/i.test(message);
}

/** Replaces a raw connection error with a friendly one; other messages pass through. */
export function friendlyMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (isNetworkError(error)) return OFFLINE_MESSAGE;
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  return fallback;
}

/** Runs a backend call again (up to `retries` more times) when it only failed because of the connection. */
export async function withNetworkRetry<T extends { error: unknown }>(
  call: () => Promise<T>,
  retries = 2,
  delayMs = 800,
): Promise<T> {
  let result = await call();
  for (let attempt = 0; attempt < retries && isNetworkError(result.error); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    result = await call();
  }
  return result;
}
