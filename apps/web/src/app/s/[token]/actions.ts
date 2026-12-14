"use server";
import type { ActionResult } from "@/lib/data/errors";
import { submitPublicSurvey } from "@/lib/data/surveys";
import type { PublicSurveyInput } from "@/lib/domain/survey-schema";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";

/**
 * Khách hàng không đăng nhập: quyền nằm ở token, hàm data kiểm token và dữ liệu.
 * Không revalidate: trang này và các trang quản trị đều render động, còn làm mới ngay sẽ thay lời cảm ơn trong SurveyForm.
 */
export async function submitSurveyAction(token: string, values: PublicSurveyInput): Promise<ActionResult<{ pass: boolean }>> {
  const db = await ensureDbReady();
  const res = submitPublicSurvey(db, token, values, getNow());
  if (res.ok) await persistDb(db);
  return res;
}
