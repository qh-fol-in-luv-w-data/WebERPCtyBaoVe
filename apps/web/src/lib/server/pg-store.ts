import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Pool, type PoolClient } from "pg";
import { toIsoVn } from "@/lib/domain/time";
import { createProductionBootstrapData } from "@/lib/mock/bootstrap-prod";
import { DEMO_NOW } from "@/lib/mock/fixtures";
import { createSeedData } from "@/lib/mock/seed";
import { getDb, setDb, type Db } from "@/lib/mock/store";
import { setRuntimeSessionSecret } from "./session-token";

interface PgGlobalState {
  pool?: Pool;
  initPromise?: Promise<Db>;
  writeQueue?: Promise<void>;
  persistedAuditIds?: Set<string>;
}

const g = globalThis as unknown as { __weberpPg?: PgGlobalState };
const pgState = (): PgGlobalState => {
  if (!g.__weberpPg) g.__weberpPg = {};
  return g.__weberpPg;
};

export function isPgEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim()) && !process.env.VITEST;
}

function getPool(): Pool {
  const s = pgState();
  if (!s.pool) {
    s.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX ?? "10"),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return s.pool;
}

async function loadMigrationSql(): Promise<string> {
  const candidates = [
    join(process.cwd(), "db", "migrations", "001_init.sql"),
    join(process.cwd(), "apps", "web", "db", "migrations", "001_init.sql"),
  ];
  for (const path of candidates) {
    if (existsSync(/*turbopackIgnore: true*/ path)) return readFile(/*turbopackIgnore: true*/ path, "utf8");
  }
  throw new Error("Không tìm thấy tệp migration db/migrations/001_init.sql");
}

export function serializeDbForPg(db: Db): Record<string, unknown> {
  const obj = {
    ...db,
    slotDates: Array.from(db.slotDates),
  } as Record<string, unknown>;
  delete obj.now;
  delete obj.contractFiles;
  return obj;
}

export function deserializeDbFromPg(raw: unknown): Db {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const rawDates = Array.isArray(obj.slotDates) ? obj.slotDates.filter((d): d is string => typeof d === "string") : [];
  return {
    ...(obj as unknown as Db),
    now: null,
    slotDates: new Set(rawDates),
    contractFiles: {},
  };
}

async function syncMirrorTables(client: PoolClient, db: Db): Promise<void> {
  const upsert = async (sql: string, rows: unknown[][]) => {
    for (const row of rows) await client.query(sql, row);
  };

  await upsert(
    `INSERT INTO branches (id, code, name, active, data) VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET code = EXCLUDED.code, name = EXCLUDED.name, active = EXCLUDED.active, data = EXCLUDED.data, updated_at = NOW()`,
    db.branches.map((b) => [b.id, b.code, b.name, b.active, JSON.stringify(b)]),
  );

  await upsert(
    `INSERT INTO customers (id, code, branch_id, name, status, data) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (id) DO UPDATE SET code = EXCLUDED.code, branch_id = EXCLUDED.branch_id, name = EXCLUDED.name, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.customers.map((c) => [c.id, c.code, c.branchId, c.name, c.status, JSON.stringify(c)]),
  );

  await upsert(
    `INSERT INTO projects (id, code, customer_id, branch_id, status, data) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (id) DO UPDATE SET code = EXCLUDED.code, customer_id = EXCLUDED.customer_id, branch_id = EXCLUDED.branch_id, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.projects.map((p) => [p.id, p.code, p.customerId, p.branchId, p.status, JSON.stringify(p)]),
  );

  await upsert(
    `INSERT INTO sites (id, code, customer_id, branch_id, status, data) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (id) DO UPDATE SET code = EXCLUDED.code, customer_id = EXCLUDED.customer_id, branch_id = EXCLUDED.branch_id, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.sites.map((s) => [s.id, s.code, s.customerId, s.branchId, s.status, JSON.stringify(s)]),
  );

  await upsert(
    `INSERT INTO employees (id, code, branch_id, status, full_name, data) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (id) DO UPDATE SET code = EXCLUDED.code, branch_id = EXCLUDED.branch_id, status = EXCLUDED.status, full_name = EXCLUDED.full_name, data = EXCLUDED.data, updated_at = NOW()`,
    db.employees.map((e) => [e.id, e.code, e.branchId, e.status, e.fullName, JSON.stringify(e)]),
  );

  await upsert(
    `INSERT INTO users (id, username, role, locked, data) VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, role = EXCLUDED.role, locked = EXCLUDED.locked, data = EXCLUDED.data, updated_at = NOW()`,
    db.users.map((u) => [u.id, u.username, u.role, u.status === "locked", JSON.stringify(u)]),
  );

  await upsert(
    `INSERT INTO rosters (id, site_id, week_start, status, data) VALUES ($1, $2, $3::date, $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET site_id = EXCLUDED.site_id, week_start = EXCLUDED.week_start, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.rosters.map((r) => [r.id, r.siteId, r.weekStart, r.status, JSON.stringify(r)]),
  );

  await upsert(
    `INSERT INTO shift_assignments (id, roster_id, site_id, employee_id, shift_date, status, data) VALUES ($1, $2, $3, $4, $5::date, $6, $7::jsonb)
     ON CONFLICT (id) DO UPDATE SET roster_id = EXCLUDED.roster_id, site_id = EXCLUDED.site_id, employee_id = EXCLUDED.employee_id, shift_date = EXCLUDED.shift_date, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.shiftAssignments.map((a) => [a.id, a.rosterId, a.siteId, a.employeeId, a.shiftDate, a.status, JSON.stringify(a)]),
  );

  await upsert(
    `INSERT INTO attendance_records (id, employee_id, site_id, work_date, status, data) VALUES ($1, $2, $3, $4::date, $5, $6::jsonb)
     ON CONFLICT (id) DO UPDATE SET employee_id = EXCLUDED.employee_id, site_id = EXCLUDED.site_id, work_date = EXCLUDED.work_date, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.attendance.map((r) => [r.id, r.employeeId, r.siteId, r.workDate, r.status, JSON.stringify(r)]),
  );

  await upsert(
    `INSERT INTO payroll_periods (id, code, status, data) VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()
     WHERE payroll_periods.status <> 'locked'`,
    db.payrollPeriods.map((p) => [p.id, p.code, p.status, JSON.stringify(p)]),
  );

  await upsert(
    `INSERT INTO payslips (id, period_id, employee_id, net_vnd, data) VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET net_vnd = EXCLUDED.net_vnd, data = EXCLUDED.data, updated_at = NOW()`,
    db.payslips.map((ps) => [ps.id, ps.periodId, ps.employeeId, Math.round(ps.netVnd), JSON.stringify(ps)]),
  );

  await upsert(
    `INSERT INTO service_contracts (id, contract_no, customer_id, status, data) VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET contract_no = EXCLUDED.contract_no, customer_id = EXCLUDED.customer_id, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.serviceContracts.map((c) => [c.id, c.contractNo, c.customerId, c.status, JSON.stringify(c)]),
  );

  await upsert(
    `INSERT INTO labor_contracts (id, contract_no, employee_id, status, data) VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET contract_no = EXCLUDED.contract_no, employee_id = EXCLUDED.employee_id, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()`,
    db.laborContracts.map((c) => [c.id, c.contractNo, c.employeeId, c.status, JSON.stringify(c)]),
  );

  await upsert(
    `INSERT INTO contract_documents (id, target_type, target_id, format, data) VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
    db.contractDocuments.map((d) => [d.id, d.contractType, d.contractId, d.source, JSON.stringify(d)]),
  );

  await upsert(
    `INSERT INTO outbox_messages (id, recipient, subject, data) VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    db.outbox.map((m) => [m.id, m.toAddress, m.subject, JSON.stringify(m)]),
  );
}

async function appendAuditLogs(client: PoolClient, db: Db): Promise<void> {
  const s = pgState();
  if (!s.persistedAuditIds) s.persistedAuditIds = new Set();
  for (const a of db.audit) {
    if (s.persistedAuditIds.has(a.id)) continue;
    await client.query(
      `INSERT INTO audit_logs (id, at, user_id, action, entity_type, entity_id, summary, before_data, after_data)
       VALUES ($1, $2::timestamptz, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [
        a.id,
        a.occurredAt || toIsoVn(new Date()),
        a.userId,
        a.action,
        a.entityType,
        a.entityId,
        a.summary,
        a.before === null ? null : JSON.stringify(a.before),
        a.after === null ? null : JSON.stringify(a.after),
      ],
    );
    s.persistedAuditIds.add(a.id);
  }
}

async function bootstrapPg(): Promise<Db> {
  const pool = getPool();
  const migrationSql = await loadMigrationSql();
  const client = await pool.connect();
  try {
    await client.query(migrationSql);

    if (!process.env.SESSION_SECRET?.trim()) {
      const secretRow = await client.query<{ value: string }>(`SELECT value FROM weberp_secrets WHERE key = 'session_secret'`);
      if (secretRow.rows[0]?.value) {
        setRuntimeSessionSecret(secretRow.rows[0].value);
      } else {
        const generated = randomBytes(32).toString("hex");
        await client.query(
          `INSERT INTO weberp_secrets (key, value) VALUES ('session_secret', $1)
           ON CONFLICT (key) DO NOTHING`,
          [generated],
        );
        const confirmed = await client.query<{ value: string }>(`SELECT value FROM weberp_secrets WHERE key = 'session_secret'`);
        setRuntimeSessionSecret(confirmed.rows[0]?.value ?? generated);
      }
    }

    const existing = await client.query<{ payload: unknown }>(`SELECT payload FROM weberp_state WHERE id = 1`);
    if (existing.rows[0]?.payload) {
      const db = deserializeDbFromPg(existing.rows[0].payload);
      setDb(db);
      const s = pgState();
      s.persistedAuditIds = new Set(db.audit.map((a) => a.id));
      return db;
    }

    const useDemoSeed = process.env.SEED_DEMO === "1" || process.env.E2E === "1";
    const db = useDemoSeed
      ? createSeedData({ now: new Date(process.env.E2E === "1" ? DEMO_NOW : Date.now()) })
      : createProductionBootstrapData();
    db.now = null;
    setDb(db);

    await client.query("BEGIN");
    try {
      await client.query(
        `INSERT INTO weberp_state (id, payload, updated_at) VALUES (1, $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, version = weberp_state.version + 1, updated_at = NOW()`,
        [JSON.stringify(serializeDbForPg(db))],
      );
      await syncMirrorTables(client, db);
      await appendAuditLogs(client, db);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
    return db;
  } finally {
    client.release();
  }
}

export async function ensureDbReady(): Promise<Db> {
  if (!isPgEnabled()) return getDb();
  const s = pgState();
  if (!s.initPromise) {
    s.initPromise = bootstrapPg().catch((err) => {
      s.initPromise = undefined;
      throw err;
    });
  }
  return s.initPromise;
}

export async function persistDb(target?: Db): Promise<void> {
  if (!isPgEnabled()) return;
  const s = pgState();
  const run = async () => {
    const db = target ?? getDb();
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `UPDATE weberp_state SET payload = $1::jsonb, version = version + 1, updated_at = NOW() WHERE id = 1`,
        [JSON.stringify(serializeDbForPg(db))],
      );
      await syncMirrorTables(client, db);
      await appendAuditLogs(client, db);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  };
  const next = (s.writeQueue ?? Promise.resolve()).then(run, run);
  s.writeQueue = next.catch(() => undefined);
  return next;
}

export async function recordFileMetadataPg(meta: { key: string; name: string; mime: string; sizeBytes: number; backend: string }): Promise<void> {
  if (!isPgEnabled()) return;
  await getPool().query(
    `INSERT INTO stored_files (key, name, mime, size_bytes, backend)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, mime = EXCLUDED.mime, size_bytes = EXCLUDED.size_bytes, backend = EXCLUDED.backend`,
    [meta.key, meta.name, meta.mime, meta.sizeBytes, meta.backend],
  );
}

export async function markOutboxSentPg(ids: readonly string[]): Promise<void> {
  if (!isPgEnabled() || ids.length === 0) return;
  await getPool().query(
    `UPDATE outbox_messages SET delivery_status = 'sent', sent_at = NOW() WHERE id = ANY($1::text[])`,
    [ids],
  );
}

export async function recordCronRun(jobName: string, status: string, summary: string): Promise<void> {
  if (!isPgEnabled()) return;
  await getPool().query(
    `INSERT INTO cron_runs (job_name, status, summary) VALUES ($1, $2, $3)`,
    [jobName, status, summary],
  );
}

export async function healthCheckDb(): Promise<{ ok: boolean; mode: "postgres" | "memory"; latencyMs: number; error?: string }> {
  const start = Date.now();
  if (!isPgEnabled()) {
    return { ok: true, mode: "memory", latencyMs: Date.now() - start };
  }
  try {
    await ensureDbReady();
    await getPool().query("SELECT 1");
    return { ok: true, mode: "postgres", latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      mode: "postgres",
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Database error",
    };
  }
}
