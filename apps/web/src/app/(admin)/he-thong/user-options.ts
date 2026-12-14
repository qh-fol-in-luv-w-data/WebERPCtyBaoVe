import { ROLE_LABEL } from "@/lib/domain/permissions";
import type { UserFormProps } from "./nguoi-dung/user-actions";
import { ROLE_ORDER, ROLE_SCOPE_TYPE, type UserFormOptions } from "@/lib/data/users";

export function userFormProps(o: UserFormOptions): UserFormProps {
  return { roles: ROLE_ORDER.map((r) => ({ value: r, label: ROLE_LABEL[r], scopeType: ROLE_SCOPE_TYPE[r] })), scopes: o.scopes, employees: o.employees };
}
export const USER_STATUS_META = {
  active: { tone: "on-time", label: "Hoạt động" },
  locked: { tone: "missed", label: "Đã khóa" },
} as const;
