import { toIsoVn } from "@/lib/domain/time";
import type { AuditEntry, ID } from "@/lib/domain/types";
import { getNow, nextId, type Db } from "@/lib/mock/store";

export function recordAudit(db: Db, entry: Omit<AuditEntry, "id" | "occurredAt">): AuditEntry {
  const full: AuditEntry = { ...entry, id: nextId("audit"), occurredAt: toIsoVn(getNow()) };
  db.audit.push(full);
  return full;
}

export function auditFor(db: Db, entityType: string, entityId: ID): AuditEntry[] {
  return db.audit.filter((a) => a.entityType === entityType && a.entityId === entityId).reverse();
}
