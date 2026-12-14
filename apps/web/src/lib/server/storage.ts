import { createHash, createHmac } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { Db } from "@/lib/mock/store";
import { recordFileMetadataPg } from "./pg-store";

export interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

export function getS3Config(): S3Config | null {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint: endpoint.replace(/\/+$/, ""),
    region: process.env.S3_REGION?.trim() || "auto",
    bucket,
    accessKeyId,
    secretAccessKey,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "0",
  };
}

export function storageMode(): "s3" | "disk" | "memory" {
  if (getS3Config()) return "s3";
  if (process.env.STORAGE_DIR?.trim()) return "disk";
  return "memory";
}

export function assertSafeStorageKey(key: string): string {
  const clean = key.replace(/^\/+/, "").trim();
  if (!clean || clean.includes("..") || clean.includes("\\") || !/^[A-Za-z0-9._/-]+$/.test(clean)) {
    throw new Error("Khóa lưu trữ tệp không hợp lệ.");
  }
  return clean;
}

const sha256Hex = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
const hmac = (key: Buffer | string, data: string) => createHmac("sha256", key).update(data).digest();

function encodeS3Path(key: string): string {
  return key.split("/").map((seg) => encodeURIComponent(seg)).join("/");
}

function formatAmzDate(now: Date): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

function signingKey(secret: string, dateStamp: string, region: string): Buffer {
  const kDate = hmac(`AWS4${secret}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  return hmac(kService, "aws4_request");
}

function buildS3Target(cfg: S3Config, key: string): { origin: string; host: string; canonicalUri: string } {
  const url = new URL(cfg.endpoint);
  const safeKey = assertSafeStorageKey(key);
  if (cfg.forcePathStyle) {
    const basePath = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
    return {
      origin: `${url.protocol}//${url.host}`,
      host: url.host,
      canonicalUri: `${basePath}/${encodeURIComponent(cfg.bucket)}/${encodeS3Path(safeKey)}`,
    };
  }
  const host = `${cfg.bucket}.${url.host}`;
  return {
    origin: `${url.protocol}//${host}`,
    host,
    canonicalUri: `/${encodeS3Path(safeKey)}`,
  };
}

export function signAwsV4Headers(
  cfg: S3Config,
  method: "GET" | "PUT" | "DELETE",
  key: string,
  payload: Buffer | "",
  extraHeaders: Record<string, string> = {},
  now: Date = new Date(),
): { url: string; headers: Record<string, string> } {
  const target = buildS3Target(cfg, key);
  const { amzDate, dateStamp } = formatAmzDate(now);
  const payloadHash = sha256Hex(payload);

  const headersToSign: Record<string, string> = {
    host: target.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    ...Object.fromEntries(Object.entries(extraHeaders).map(([k, v]) => [k.toLowerCase(), v.trim()])),
  };

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join("");
  const signedHeaders = sortedKeys.join(";");
  const canonicalRequest = [method, target.canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(cfg.secretAccessKey, dateStamp, cfg.region)).update(stringToSign).digest("hex");

  return {
    url: `${target.origin}${target.canonicalUri}`,
    headers: {
      ...extraHeaders,
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

export function createPresignedUrl(
  cfg: S3Config,
  key: string,
  expiresSeconds: number = 300,
  now: Date = new Date(),
): string {
  const target = buildS3Target(cfg, key);
  const { amzDate, dateStamp } = formatAmzDate(now);
  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const params = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.max(1, Math.min(604800, Math.floor(expiresSeconds)))),
    "X-Amz-SignedHeaders": "host",
  });
  const sortedQuery = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  const canonicalRequest = ["GET", target.canonicalUri, sortedQuery, `host:${target.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(cfg.secretAccessKey, dateStamp, cfg.region)).update(stringToSign).digest("hex");
  return `${target.origin}${target.canonicalUri}?${sortedQuery}&X-Amz-Signature=${signature}`;
}

export async function s3Put(cfg: S3Config, key: string, body: Buffer, contentType: string): Promise<void> {
  const signed = signAwsV4Headers(cfg, "PUT", key, body, { "content-type": contentType });
  const res = await fetch(signed.url, { method: "PUT", headers: signed.headers, body: new Uint8Array(body) });
  if (!res.ok) throw new Error(`S3 PUT thất bại (${res.status})`);
}

export async function s3Get(cfg: S3Config, key: string): Promise<Buffer | null> {
  const signed = signAwsV4Headers(cfg, "GET", key, "");
  const res = await fetch(signed.url, { method: "GET", headers: signed.headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`S3 GET thất bại (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

export async function s3Delete(cfg: S3Config, key: string): Promise<void> {
  const signed = signAwsV4Headers(cfg, "DELETE", key, "");
  const res = await fetch(signed.url, { method: "DELETE", headers: signed.headers });
  if (!res.ok && res.status !== 404) throw new Error(`S3 DELETE thất bại (${res.status})`);
}

function diskPaths(dir: string, key: string): { filePath: string; metaPath: string } {
  const root = resolve(dir);
  const safeKey = assertSafeStorageKey(key);
  const filePath = resolve(join(root, safeKey));
  if (!filePath.startsWith(`${root}/`)) throw new Error("Đường dẫn tệp vượt quá thư mục lưu trữ.");
  return { filePath, metaPath: `${filePath}.meta.json` };
}

export async function saveBinaryFile(
  key: string,
  file: { name: string; mime: string; bytes: Buffer },
  db: Db,
): Promise<void> {
  const safeKey = assertSafeStorageKey(key);
  db.contractFiles[safeKey] = file;

  const s3 = getS3Config();
  if (s3) {
    await s3Put(s3, safeKey, file.bytes, file.mime);
    await recordFileMetadataPg({ key: safeKey, name: file.name, mime: file.mime, sizeBytes: file.bytes.length, backend: "s3" });
    return;
  }

  const dir = process.env.STORAGE_DIR?.trim();
  if (dir) {
    const { filePath, metaPath } = diskPaths(dir, safeKey);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, file.bytes);
    await writeFile(metaPath, JSON.stringify({ name: file.name, mime: file.mime }), "utf8");
    await recordFileMetadataPg({ key: safeKey, name: file.name, mime: file.mime, sizeBytes: file.bytes.length, backend: "disk" });
    return;
  }

  await recordFileMetadataPg({ key: safeKey, name: file.name, mime: file.mime, sizeBytes: file.bytes.length, backend: "memory" });
}

export async function loadBinaryFile(
  key: string,
  db: Db,
  fallbackMeta?: { name: string; mime: string },
): Promise<{ name: string; mime: string; bytes: Buffer } | null> {
  const safeKey = assertSafeStorageKey(key);
  const cached = db.contractFiles[safeKey];
  if (cached) return cached;

  const s3 = getS3Config();
  if (s3) {
    const bytes = await s3Get(s3, safeKey);
    if (bytes) {
      const loaded = {
        name: fallbackMeta?.name ?? safeKey.split("/").at(-1) ?? safeKey,
        mime: fallbackMeta?.mime ?? "application/octet-stream",
        bytes,
      };
      db.contractFiles[safeKey] = loaded;
      return loaded;
    }
  }

  const dir = process.env.STORAGE_DIR?.trim();
  if (dir) {
    const { filePath, metaPath } = diskPaths(dir, safeKey);
    if (existsSync(/*turbopackIgnore: true*/ filePath)) {
      const bytes = await readFile(/*turbopackIgnore: true*/ filePath);
      let meta = fallbackMeta;
      if (existsSync(/*turbopackIgnore: true*/ metaPath)) {
        try {
          meta = JSON.parse(await readFile(/*turbopackIgnore: true*/ metaPath, "utf8")) as { name: string; mime: string };
        } catch {
          // ignore malformed meta file and fall back
        }
      }
      const loaded = {
        name: meta?.name ?? safeKey.split("/").at(-1) ?? safeKey,
        mime: meta?.mime ?? "application/octet-stream",
        bytes,
      };
      db.contractFiles[safeKey] = loaded;
      return loaded;
    }
  }

  return null;
}
