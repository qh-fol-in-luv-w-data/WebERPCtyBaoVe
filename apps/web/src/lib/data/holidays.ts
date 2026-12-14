import type { Holiday, ISODate } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

export function listHolidays(db: Pick<Db, "holidays">, from: ISODate, to: ISODate): Holiday[] {
  return db.holidays.filter((h) => h.date >= from && h.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

export function holidaySet(db: Pick<Db, "holidays">): ReadonlySet<ISODate> {
  return new Set(db.holidays.map((h) => h.date));
}
