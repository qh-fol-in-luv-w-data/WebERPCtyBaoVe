import type { CompanySettings } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

/** Thông tin công ty đang dùng (Q26). `COMPANY` trong domain chỉ còn là giá trị seed. */
export function getCompany(db: Pick<Db, "settings">): CompanySettings {
  return db.settings.company;
}
