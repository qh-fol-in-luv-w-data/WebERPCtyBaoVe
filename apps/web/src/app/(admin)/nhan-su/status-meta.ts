import { CircleCheck, CircleDashed, CircleX, Clock, UserCheck, UserMinus, UserX } from "lucide-react";
import type { Tone } from "@/components/patterns/status-config";
import type { CertStatus } from "@/lib/domain/employee";
import type { EmployeeStatus } from "@/lib/domain/types";

export const CERT_STATUS_META: Record<CertStatus, { label: string; tone: Tone; icon: typeof CircleCheck }> = {
  valid: { label: "Còn hạn", tone: "on-time", icon: CircleCheck },
  expiring: { label: "Sắp hết hạn", tone: "late", icon: Clock },
  expired: { label: "Đã hết hạn", tone: "missed", icon: CircleX },
  none: { label: "Chưa có", tone: "upcoming", icon: CircleDashed },
};
export const EMPLOYEE_STATUS_TONE: Record<EmployeeStatus, { tone: Tone; icon: typeof UserCheck }> = {
  active: { tone: "on-time", icon: UserCheck }, on_leave: { tone: "late", icon: UserMinus }, terminated: { tone: "upcoming", icon: UserX },
};
