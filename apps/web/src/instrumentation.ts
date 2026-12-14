const g = globalThis as unknown as { __weberpCronTimer?: NodeJS.Timeout };

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.ENABLE_INTERNAL_CRON !== "1") {
    return;
  }
  if (g.__weberpCronTimer) return;
  const intervalMs = Math.max(60_000, Number(process.env.CRON_INTERVAL_MS ?? "900000"));
  const { ensureDbReady } = await import("./lib/server/pg-store");
  const { runScheduledJobs } = await import("./lib/server/cron");
  const { getNow } = await import("./lib/mock/store");

  g.__weberpCronTimer = setInterval(() => {
    void ensureDbReady()
      .then((db) => runScheduledJobs(db, getNow()))
      .catch(() => undefined);
  }, intervalMs);
  g.__weberpCronTimer.unref();
}
