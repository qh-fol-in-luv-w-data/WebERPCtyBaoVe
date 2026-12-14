import { formatDate } from "@/lib/domain/format";
import type { ISODate } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

/** Ghi vào dữ liệu của kỳ lương đã khóa (NFR-11). `withCtx` trả thông báo này cho người dùng. */
export class PayrollLockedError extends Error {
  constructor(message = "Kỳ lương đã khóa. Mọi sửa đổi phải làm bằng điều chỉnh ở kỳ sau.") { super(message); this.name = "PayrollLockedError"; }
}

/** Ngày cuối của kỳ khóa muộn nhất, hoặc null nếu chưa khóa kỳ nào */
export function lockedThrough(db: Pick<Db, "payrollPeriods">): ISODate | null {
  const ends = db.payrollPeriods.filter((p) => p.status === "locked").map((p) => p.endDate).sort();
  return ends.at(-1) ?? null;
}

/** Chặn ghi vào ngày thuộc kỳ đã khóa (chấm công, đơn giá, điều chỉnh) */
export function assertPeriodOpen(db: Pick<Db, "payrollPeriods">, date: ISODate): void {
  const through = lockedThrough(db);
  if (through !== null && date <= through) throw new PayrollLockedError(`Ngày ${formatDate(date)} thuộc kỳ lương đã khóa. Mọi sửa đổi phải làm bằng điều chỉnh ở kỳ sau.`);
}
