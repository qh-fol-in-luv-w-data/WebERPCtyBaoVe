import { formatTime } from "@/lib/domain/format";
import { classifyCapture, computeSlotStatus } from "@/lib/domain/patrol";
import { can } from "@/lib/domain/permissions";
import { hammingHex, NEAR_DUPLICATE_MAX_DISTANCE } from "@/lib/domain/photo-hash";
import { submissionInputSchema, type SubmitErrorCode } from "@/lib/domain/submission-schema";
import { toIsoVn } from "@/lib/domain/time";
import type { ID, Incident, PatrolSubmission, SlotStatus } from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { nextId } from "@/lib/mock/store";
import { ensureIncidentAction } from "./action-items";
import { recordAudit } from "./audit";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type { SubmitErrorCode };
type FailStatus = 400 | 403 | 404 | 409 | 413 | 422;
export type SubmitResult =
  | { ok: true; httpStatus: 200 | 201; data: { id: ID; slotId: ID; status: SlotStatus; replay: boolean } }
  | { ok: false; httpStatus: FailStatus; code: SubmitErrorCode; error: string; fieldErrors?: Record<string, string> };

export const SUBMIT_MESSAGES: Record<SubmitErrorCode, string> = {
  FORBIDDEN: "Tài khoản không được nộp tuần tra cho ô này.",
  INVALID: INVALID_MESSAGE,
  SLOT_NOT_FOUND: "Không tìm thấy ô tuần tra.",
  SLOT_DONE: "Ô này đã được ghi nhận.",
  DUPLICATE_PHOTO: "Ảnh đã được sử dụng",
  TOO_EARLY: "Chưa đến giờ tuần tra ô này",
  TOO_LATE: "Đã quá thời gian ân hạn – ô bị tính bỏ sót. Báo chỉ huy nếu có lý do.",
  CLOCK_AHEAD: "Giờ trên điện thoại nhanh hơn giờ hệ thống quá 5 phút. Chỉnh lại giờ điện thoại rồi chụp lại.",
  NOTE_REQUIRED: "Mô tả tình huống không an toàn",
  PHOTOS_REQUIRED: "Chưa đủ số ảnh tối thiểu cho điểm này.",
  CHECKLIST_INCOMPLETE: "Chưa trả lời đủ các mục checklist bắt buộc.",
  PHOTO_TOO_LARGE: "Ảnh quá lớn (tối đa 1,5 MB mỗi ảnh).",
  REPORT_LOCKED: "Báo cáo ngày của ô này đã được duyệt – không nhận thêm lượt tuần tra. Báo chỉ huy nếu có lý do.",
  CLIENT_ID_CONFLICT: "Mã lượt chụp đã dùng cho nội dung khác – lượt này không được lưu. Chụp lại nếu ô còn mở.",
};
/** Gửi bù quá 12 giờ sau hạn ân hạn của ô (khớp cửa sổ ±12 giờ của app) */
const SERVER_TOO_LATE_MESSAGE = "Đã quá 12 giờ sau hạn của ô – không nhận gửi bù. Báo chỉ huy nếu có lý do.";
const LATE_SUBMIT_LIMIT_MS = 12 * 3_600_000;

const MAX_PHOTO_BYTES = 1_500_000;
const CLOCK_TOLERANCE_MS = 5 * 60_000;
const fail = (httpStatus: FailStatus, code: SubmitErrorCode, extra: { error?: string; fieldErrors?: Record<string, string> } = {}): SubmitResult =>
  ({ ok: false, httpStatus, code, error: extra.error ?? SUBMIT_MESSAGES[code], ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}) });

export function submitPatrol(ctx: Ctx, raw: unknown): SubmitResult {
  const { db, user } = ctx;
  const scope = user.scope;
  if (!can(user, "patrol.submit") || scope.type !== "site" || !user.employeeId) return fail(403, "FORBIDDEN");
  const parsed = submissionInputSchema.safeParse(raw);
  if (!parsed.success) return fail(400, "INVALID", { fieldErrors: fieldErrorsOf(parsed.error) });
  const v = parsed.data;

  // Băm nội dung ảnh gửi lên: gửi lại cùng clientId chỉ là replay khi đúng ô và đúng ảnh
  const payloadHash = sha256Hex(v.photos.map((p) => p.dataUrl).join("\n"));
  const replay = db.submissions.find((s) => s.clientId === v.clientId);
  if (replay) {
    if (replay.employeeId !== user.employeeId) return fail(403, "FORBIDDEN");
    if (replay.slotId !== v.slotId || (replay.payloadHash !== undefined && replay.payloadHash !== payloadHash)) return fail(409, "CLIENT_ID_CONFLICT");
    const slot = db.slots.find((s) => s.id === replay.slotId)!;
    return { ok: true, httpStatus: 200, data: { id: replay.id, slotId: replay.slotId, status: computeSlotStatus(slot, replay, ctx.now), replay: true } };
  }

  const slot = db.slots.find((s) => s.id === v.slotId);
  if (!slot) return fail(404, "SLOT_NOT_FOUND");
  if (slot.siteId !== scope.siteId) return fail(403, "FORBIDDEN");
  if (db.submissions.some((s) => s.slotId === slot.id)) return fail(409, "SLOT_DONE");
  // Báo cáo ngày đã duyệt/đã gửi KH là số liệu chốt: không nhận thêm bài nộp cho ngày đó (kể cả gửi lùi giờ)
  const report = db.dailyReports.find((r) => r.siteId === slot.siteId && r.reportDate === slot.slotDate);
  if (report && report.status !== "draft") return fail(409, "REPORT_LOCKED");
  if (ctx.now.getTime() > Date.parse(slot.graceUntil) + LATE_SUBMIT_LIMIT_MS) return fail(409, "TOO_LATE", { error: SERVER_TOO_LATE_MESSAGE });

  // Thiết kế có chủ đích: trạng thái ô tính theo giờ chụp trên thiết bị (capturedAt), vì ảnh chụp offline phải giữ giờ chụp thật.
  // Giới hạn lùi giờ: chỉ nhận trong 12 giờ sau hạn ân hạn của ô và khi báo cáo ngày chưa duyệt (chặn ở trên).
  // Chênh lệch giờ thiết bị/server hiện cho chỉ huy ở chi tiết ô.
  const captured = new Date(v.capturedAt);
  if (captured.getTime() > ctx.now.getTime() + CLOCK_TOLERANCE_MS) return fail(422, "CLOCK_AHEAD");
  const timing = classifyCapture(slot, captured);
  if (timing === "too_early") return fail(422, "TOO_EARLY");
  if (timing === "too_late") return fail(422, "TOO_LATE");

  const schedule = db.schedules.find((s) => s.id === slot.scheduleId)!;
  if (v.photos.length < schedule.minPhotos) return fail(422, "PHOTOS_REQUIRED", { error: `Cần ít nhất ${schedule.minPhotos} ảnh cho điểm này.` });
  const checklist = db.checklists.find((c) => c.id === schedule.checklistTemplateId)!;
  const answers = checklist.items.map((it) => ({ item: it, result: v.answers.find((a) => a.itemId === it.id)?.result }));
  if (answers.some((a) => a.item.required && !a.result)) return fail(422, "CHECKLIST_INCOMPLETE");
  const unsafe = answers.some((a) => a.result === "unsafe");
  if (unsafe && !v.note) return fail(422, "NOTE_REQUIRED", { fieldErrors: { note: SUBMIT_MESSAGES.NOTE_REQUIRED } });

  const bytes = v.photos.map((p) => Buffer.from(p.dataUrl.slice(p.dataUrl.indexOf(",") + 1), "base64"));
  if (bytes.some((b) => b.length === 0 || b.length > MAX_PHOTO_BYTES)) return fail(413, "PHOTO_TOO_LARGE");
  if (bytes.some((b) => !(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff))) {
    return fail(400, "INVALID", { fieldErrors: { photos: "Ảnh phải là tệp JPEG hợp lệ" } });
  }
  const hashes = bytes.map((b) => sha256Hex(b));
  const used = new Set(db.submissions.flatMap((s) => s.photoHashes));
  if (new Set(hashes).size !== hashes.length || hashes.some((h) => used.has(h))) return fail(409, "DUPLICATE_PHOTO");

  // aHash do client gửi nên cờ "ảnh gần giống" chỉ là tín hiệu yếu; ảnh trùng hệt vẫn bị chặn bằng SHA-256 tính ở server.
  const siteSlotIds = new Set(db.slots.filter((s) => s.siteId === slot.siteId).map((s) => s.id));
  const siteAHashes = db.submissions.filter((s) => siteSlotIds.has(s.slotId)).flatMap((s) => s.photoAHashes ?? []);
  const nearDuplicate = v.photos.some((p) => siteAHashes.some((h) => hammingHex(h, p.aHash) <= NEAR_DUPLICATE_MAX_DISTANCE));

  const sub: PatrolSubmission = {
    id: nextId("ps"), clientId: v.clientId, payloadHash, slotId: slot.id, employeeId: user.employeeId,
    capturedAtDevice: toIsoVn(captured), receivedAtServer: toIsoVn(ctx.now),
    overallResult: unsafe ? "unsafe" : "safe", note: v.note,
    photoHashes: hashes, photoAHashes: v.photos.map((p) => p.aHash), photoUrls: v.photos.map((p) => p.dataUrl),
    answers: answers.map((a) => ({ itemId: a.item.id, result: a.result ?? "safe" })), nearDuplicate,
  };
  db.submissions.push(sub);
  if (unsafe) {
    const incident: Incident = { id: nextId("inc"), siteId: slot.siteId, projectId: slot.projectId, submissionId: sub.id, reportedBy: user.employeeId, occurredAt: sub.capturedAtDevice, severity: "medium", incidentType: "Không an toàn khi tuần tra", description: v.note!, status: "open" };
    db.incidents.push(incident);
    // Gửi lại cùng clientId đã thoát ở nhánh replay phía trên nên không tới đây lần hai
    ensureIncidentAction(db, incident, user.id, ctx.now);
  }
  const point = db.patrolPoints.find((p) => p.id === slot.patrolPointId)!;
  recordAudit(db, {
    userId: user.id, action: "patrol.submit", entityType: "patrol_slot", entityId: slot.id,
    summary: `Nộp tuần tra ${point.code} lúc ${formatTime(captured)}${unsafe ? " – không an toàn" : ""}`, before: null, after: { submissionId: sub.id, nearDuplicate },
  });
  return { ok: true, httpStatus: 201, data: { id: sub.id, slotId: slot.id, status: computeSlotStatus(slot, sub, ctx.now), replay: false } };
}
