import type { ChipMeta } from "@/components/patterns/business-status";
import type { ContractPhase } from "@/lib/domain/contract";
import type { ContractDocSource, ContractDocStatus, TemplateStatus } from "@/lib/domain/types";

export const CONTRACT_PHASE_META: Record<ContractPhase, ChipMeta> = {
  draft: { label: "Nháp", tone: "pending-sync" }, active: { label: "Hiệu lực", tone: "on-time" }, expiring: { label: "Sắp hết hạn", tone: "late" },
  expired: { label: "Hết hạn", tone: "missed" }, terminated: { label: "Đã chấm dứt", tone: "missed" },
};
export const DOC_STATUS_META: Record<ContractDocStatus, ChipMeta> = { draft: { label: "Chờ duyệt", tone: "pending-sync" }, approved: { label: "Đã duyệt", tone: "on-time" } };
export const TEMPLATE_STATUS_META: Record<TemplateStatus, ChipMeta> = {
  draft: { label: "Bản nháp", tone: "pending-sync" }, legal_approved: { label: "Pháp chế đã duyệt", tone: "on-time" }, retired: { label: "Ngừng dùng", tone: "missed" },
};
export const DOC_SOURCE_LABEL: Record<ContractDocSource, string> = { upload_word: "Tải lên Word", upload_scan: "Bản scan", generated: "Soạn từ mẫu" };
export const CONTRACT_TYPE_LABEL = { service: "HĐ dịch vụ", labor: "HĐ lao động" } as const;
export const DOC_KIND_LABEL = { main: "Hợp đồng chính", annex: "Phụ lục" } as const;

/** 2.480.000 byte → "2,4 MB" */
export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("vi-VN")} KB`;
  return `${(Math.round((bytes / 1024 / 1024) * 10) / 10).toLocaleString("vi-VN")} MB`;
}
