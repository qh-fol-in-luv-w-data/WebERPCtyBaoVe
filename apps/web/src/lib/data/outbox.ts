import { toIsoVn } from "@/lib/domain/time";
import type { ID, OutboxMessage } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";

/** "Gửi" email = ghi vào hộp thư đi giả. Không gọi dịch vụ ngoài. Hàm nội bộ: nơi gọi đã kiểm quyền. */
export function sendOutbox(db: Db, msg: Omit<OutboxMessage, "id" | "createdAt">, now: Date): OutboxMessage {
  const full: OutboxMessage = { ...msg, id: nextId("ob"), createdAt: toIsoVn(now) };
  db.outbox.push(full);
  return full;
}

/** Mới nhất trước. relatedId: id lời mời khảo sát, hoặc "<siteId>:<weekStart>" với nhắc báo cáo tuần */
export function outboxFor(db: Db, relatedType: OutboxMessage["relatedType"], relatedId: ID): OutboxMessage[] {
  return db.outbox.filter((m) => m.relatedType === relatedType && m.relatedId === relatedId).reverse();
}
