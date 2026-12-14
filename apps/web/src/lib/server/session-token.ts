import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Db } from "@/lib/mock/store";

const g = globalThis as unknown as { __weberpSessionSecret?: string };
const TOKEN_VERSION = "v1";
const DEFAULT_TTL_SECONDS = 7 * 24 * 3600;

export function setRuntimeSessionSecret(secret: string): void {
  if (secret.trim()) g.__weberpSessionSecret = secret.trim();
}

export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  if (!g.__weberpSessionSecret) {
    g.__weberpSessionSecret = randomBytes(32).toString("hex");
  }
  return g.__weberpSessionSecret;
}

export function passwordVersion(db: Pick<Db, "userPasswords">, userId: string): string {
  const hash = db.userPasswords[userId] ?? "default";
  return createHash("sha256").update(hash).digest("base64url").slice(0, 12);
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSessionToken(
  userId: string,
  pwVer: string,
  now: Date = new Date(),
  ttlSeconds: number = DEFAULT_TTL_SECONDS,
): string {
  const exp = Math.floor(now.getTime() / 1000) + ttlSeconds;
  const payload = `${TOKEN_VERSION}.${userId}.${pwVer}.${exp}`;
  const sig = signPayload(payload, getSessionSecret());
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string,
  now: Date = new Date(),
): { userId: string; pwVer: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 5) return null;
  const [ver, userId, pwVer, expStr, sig] = parts;
  if (ver !== TOKEN_VERSION || !userId || !pwVer || !expStr || !sig) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Math.floor(now.getTime() / 1000)) return null;

  const expected = signPayload(`${ver}.${userId}.${pwVer}.${expStr}`, getSessionSecret());
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  return { userId, pwVer, exp };
}

export function resolveSessionUserId(
  rawCookie: string | undefined,
  db: Pick<Db, "userPasswords">,
  now: Date = new Date(),
): string | null {
  if (!rawCookie) return null;
  if (rawCookie.startsWith(`${TOKEN_VERSION}.`)) {
    const parsed = verifySessionToken(rawCookie, now);
    if (!parsed) return null;
    return parsed.pwVer === passwordVersion(db, parsed.userId) ? parsed.userId : null;
  }
  return process.env.E2E === "1" ? rawCookie : null;
}
