import { z } from "zod";
import { EDUCATION_LABEL, formatTenure } from "@/lib/domain/employee";
import { maskIdNumber } from "@/lib/domain/employee-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import { nextId } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import type { ActionResult } from "./errors";
import { assertEmployeeInScope, requirePerm } from "./guards";
import { courseResultsOf } from "./training-results";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type ProfileGroupKey = "personal" | "qualifications" | "training" | "tenure" | "sites" | "rewards" | "disciplines";
export const PROFILE_GROUPS: readonly { key: ProfileGroupKey; label: string }[] = [
  { key: "personal", label: "Thông tin cá nhân" },
  { key: "qualifications", label: "Trình độ, bằng cấp, chứng chỉ" },
  { key: "training", label: "Các khóa đào tạo đã tham gia" },
  { key: "tenure", label: "Thâm niên" },
  { key: "sites", label: "Các mục tiêu đã làm" },
  { key: "rewards", label: "Khen thưởng" },
  { key: "disciplines", label: "Kỷ luật" },
];

export interface ProfileSheet {
  employeeId: ID; code: string; fullName: string; genderLabel: string; dob: ISODate; hometown: string; currentAddress: string; idNumber: string; jobTitle: string; branchName: string;
  educationLabel: string; professionalLevel: string | null;
  qualifications: { name: string; docNo: string | null; issuer: string; issueDate: ISODate; expiryDate: ISODate | null }[];
  training: { courseName: string; completedAt: ISODate; score: number | null; passed: boolean }[];
  hireDate: ISODate; tenure: string;
  sites: { siteName: string; customerName: string; address: string; from: ISODate; to: ISODate | null; role: string }[];
  rewards: { date: ISODate; title: string; description: string; decisionNo: string | null }[];
  disciplines: { date: ISODate; title: string; description: string; decisionNo: string | null }[];
}
export interface ExportTarget { customerId: ID; customerName: string; projects: { id: ID; name: string }[] }

export function buildProfileSheets(ctx: Ctx, ids: ID[]): ProfileSheet[] {
  requirePerm(ctx, "profile.export");
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const sensitive = can(ctx.user, "employee.read_sensitive");
  return [...new Set(ids)].slice(0, 50).map((id) => {
    const e = assertEmployeeInScope(ctx, id);
    const conduct = db.conduct.filter((c) => c.employeeId === id).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    const toRow = (c: (typeof conduct)[number]) => ({ date: c.eventDate, title: c.title, description: c.description, decisionNo: c.decisionNo });
    return {
      employeeId: id, code: e.code, fullName: e.fullName, genderLabel: e.gender === "male" ? "Nam" : "Nữ", dob: e.dob, hometown: e.hometown,
      currentAddress: e.currentAddress, idNumber: sensitive ? e.idNumber : maskIdNumber(e.idNumber), jobTitle: e.jobTitle,
      branchName: db.branches.find((b) => b.id === e.branchId)?.name ?? "",
      educationLabel: EDUCATION_LABEL[e.educationLevel], professionalLevel: e.professionalLevel,
      qualifications: db.qualifications.filter((q) => q.employeeId === id).sort((a, b) => b.issueDate.localeCompare(a.issueDate))
        .map((q) => ({ name: q.name, docNo: q.docNo, issuer: q.issuer, issueDate: q.issueDate, expiryDate: q.expiryDate })),
      training: courseResultsOf(db, id).filter((c) => c.completedAt).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
        .map((c) => ({ courseName: c.courseName, completedAt: c.completedAt!, score: c.bestScore, passed: c.passed })),
      hireDate: e.hireDate, tenure: formatTenure(e.hireDate, e.terminationDate ?? today),
      sites: db.assignments.filter((a) => a.employeeId === id).sort((a, b) => b.startDate.localeCompare(a.startDate)).map((a) => {
        const s = db.sites.find((x) => x.id === a.siteId)!;
        return { siteName: s.name, customerName: db.customers.find((c) => c.id === s.customerId)?.name ?? "", address: s.address, from: a.startDate, to: a.endDate, role: a.assignmentRole === "commander" ? "Chỉ huy" : "Bảo vệ" };
      }),
      rewards: conduct.filter((c) => c.kind === "reward").map(toRow),
      disciplines: conduct.filter((c) => c.kind === "discipline").map(toRow),
    };
  });
}

export function exportTargets(ctx: Ctx): ExportTarget[] {
  requirePerm(ctx, "profile.export");
  const { db } = ctx;
  return db.customers
    .filter((c) => inScope(ctx.user.scope, { branchId: c.branchId, siteIds: db.sites.filter((s) => s.customerId === c.id).map((s) => s.id) }))
    .map((c) => ({ customerId: c.id, customerName: c.name, projects: db.projects.filter((p) => p.customerId === c.id).map((p) => ({ id: p.id, name: p.name })) }));
}

const exportSchema = z.object({
  employeeIds: z.array(z.string()).min(1, "Chọn ít nhất một nhân viên").max(50, "Chọn tối đa 50 nhân viên mỗi lần xuất").transform((a) => [...new Set(a)]),
  customerId: z.string().min(1, "Chọn khách hàng nhận lý lịch"),
  projectId: z.string().transform((v) => v || null),
  hiddenGroups: z.array(z.enum(["personal", "qualifications", "training", "tenure", "sites", "rewards", "disciplines"])),
  showIdNumber: z.boolean(),
});

export function recordProfileExport(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "profile.export");
  const parsed = exportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const target = exportTargets(ctx).find((t) => t.customerId === v.customerId);
  if (!target) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { customerId: "Khách hàng ngoài phạm vi của bạn" } };
  if (v.projectId && !target.projects.some((p) => p.id === v.projectId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { projectId: "Dự án không thuộc khách hàng đã chọn" } };
  for (const id of v.employeeIds) assertEmployeeInScope(ctx, id);
  // Người thiếu employee.read_sensitive chỉ có CCCD đã che trong phiếu: ghi đúng sự thật là id_number bị ẩn
  const showIdNumber = v.showIdNumber && can(ctx.user, "employee.read_sensitive");
  const hiddenGroups = [...v.hiddenGroups, ...(showIdNumber ? [] : ["id_number"])];
  const record = { id: nextId("px"), exportedBy: ctx.user.id, customerId: v.customerId, projectId: v.projectId, employeeIds: v.employeeIds, hiddenGroups, exportedAt: toIsoVn(ctx.now) };
  ctx.db.exports.push(record);
  for (const id of v.employeeIds) {
    recordAudit(ctx.db, { userId: ctx.user.id, action: "profile.export", entityType: "employee", entityId: id, summary: `Xuất lý lịch cho ${target.customerName}`, before: null, after: { exportId: record.id, hiddenGroups } });
  }
  return { ok: true, data: { id: record.id } };
}
