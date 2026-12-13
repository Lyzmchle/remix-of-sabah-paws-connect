import { describe, expect, it } from "vitest";

import { friendlyMessage, isNetworkError, OFFLINE_MESSAGE, withNetworkRetry } from "@/lib/network";

describe("connection problems", () => {
  it("recognises a dropped connection but not a real refusal", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError({ name: "AuthRetryableFetchError", message: "x" })).toBe(true);
    expect(isNetworkError({ message: "Invalid login credentials" })).toBe(false);
  });
  it("never shows the raw 'Failed to fetch' text", () => {
    expect(friendlyMessage(new TypeError("Failed to fetch"))).toBe(OFFLINE_MESSAGE);
    expect(friendlyMessage(new Error("Invalid login credentials"))).toBe("Invalid login credentials");
  });
  it("tries again by itself and carries on once the connection is back", async () => {
    let calls = 0;
    const result = await withNetworkRetry(async () => {
      calls += 1;
      return calls < 3 ? { error: new TypeError("Failed to fetch") } : { error: null };
    }, 2, 1);
    expect(calls).toBe(3);
    expect(result.error).toBeNull();
  });
  it("does not repeat a call that was refused", async () => {
    let calls = 0;
    await withNetworkRetry(async () => {
      calls += 1;
      return { error: { message: "Invalid login credentials" } };
    }, 2, 1);
    expect(calls).toBe(1);
  });
});
