export const MAX_LOGIN_FAILURES = 10;
export const LOGIN_WINDOW_MS = 15 * 60_000;

const g = globalThis as unknown as { __weberpLoginFailures?: Map<string, number[]> };

function store(): Map<string, number[]> {
  if (!g.__weberpLoginFailures) g.__weberpLoginFailures = new Map();
  return g.__weberpLoginFailures;
}

function prune(list: number[], nowMs: number): number[] {
  const cutoff = nowMs - LOGIN_WINDOW_MS;
  return list.filter((ts) => ts > cutoff);
}

export function clientIpFromHeaders(hdrs: Pick<Headers, "get">): string {
  const fwd = hdrs.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return hdrs.get("x-real-ip")?.trim() || "unknown";
}

export function checkLoginRateLimit(keys: readonly string[], nowMs: number = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const map = store();
  let blockedUntil = 0;
  for (const key of keys) {
    if (!key) continue;
    const recent = prune(map.get(key) ?? [], nowMs);
    if (recent.length > 0) map.set(key, recent);
    else map.delete(key);
    if (recent.length >= MAX_LOGIN_FAILURES) {
      const oldest = recent[0]!;
      blockedUntil = Math.max(blockedUntil, oldest + LOGIN_WINDOW_MS);
    }
  }
  if (blockedUntil > nowMs) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((blockedUntil - nowMs) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordLoginFailure(keys: readonly string[], nowMs: number = Date.now()): void {
  const map = store();
  for (const key of keys) {
    if (!key) continue;
    const recent = prune(map.get(key) ?? [], nowMs);
    recent.push(nowMs);
    map.set(key, recent);
  }
}

export function clearLoginFailures(keys: readonly string[]): void {
  const map = store();
  for (const key of keys) {
    if (key) map.delete(key);
  }
}

export function resetRateLimiter(): void {
  store().clear();
}
