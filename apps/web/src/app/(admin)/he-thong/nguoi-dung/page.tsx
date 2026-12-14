import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { listUsers, ROLE_ORDER, userFormOptions } from "@/lib/data/users";
import { formatDateTime } from "@/lib/domain/format";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { UserRoleTabs } from "../system-tabs";
import { USER_STATUS_META, userFormProps } from "../user-options";
import { UserDialog } from "./user-actions";

export const metadata = { title: "Người dùng" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ vai?: string; tt?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("system.admin");
  const role = ROLE_ORDER.includes(sp.vai as never) ? sp.vai! : "";
  const status = sp.tt === "active" || sp.tt === "locked" ? sp.tt : "";
  const rows = listUsers(ctx, { role, status });
  return (
    <>
      <PageHeader title="Người dùng & phân quyền" description="Tài khoản đăng nhập, vai trò và phạm vi dữ liệu. Không xóa tài khoản: khóa để chặn đăng nhập."
        actions={<UserDialog opts={userFormProps(userFormOptions(ctx))} />} />
      <UserRoleTabs active="nguoi-dung" />
      <div className="flex flex-wrap gap-3">
        <UrlSelect param="vai" label="Vai trò" value={role} allLabel="Mọi vai trò" options={ROLE_ORDER.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
        <UrlSelect param="tt" label="Trạng thái" value={status} allLabel="Mọi trạng thái" options={[{ value: "active", label: "Hoạt động" }, { value: "locked", label: "Đã khóa" }]} />
      </div>
      <SimpleTable caption="Danh sách người dùng" empty="Không có tài khoản nào khớp bộ lọc."
        columns={["Tài khoản", "Vai trò", "Phạm vi", "Nhân viên", "Đăng nhập gần nhất", "Trạng thái"]}
        rows={rows.map((u) => ({ key: u.id, cells: [
          <span key="u" className="grid gap-0.5">
            <Link className="font-medium text-accent-foreground hover:underline" href={`/he-thong/nguoi-dung/${u.id}`}>{u.displayName}</Link>
            <span className="font-mono text-[13px] text-muted-foreground">{u.username}</span>
          </span>,
          u.roleLabel, u.scopeLabel,
          u.employee ? <Link key="e" className="text-accent-foreground hover:underline" href={`/nhan-su/${u.employee.id}`}>{u.employee.code} · {u.employee.name}</Link> : "—",
          <span key="l" className="whitespace-nowrap tabular-nums">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Chưa đăng nhập"}</span>,
          <StatusChip key="s" {...USER_STATUS_META[u.status]} />,
        ] }))} />
    </>
  );
}
