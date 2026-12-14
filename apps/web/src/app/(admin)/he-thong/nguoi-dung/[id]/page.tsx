import Link from "next/link";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { PageHeader } from "@/components/patterns/page-header";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getUser, userFormOptions } from "@/lib/data/users";
import { formatDateTime } from "@/lib/domain/format";
import { scopeKey } from "@/lib/domain/permissions";
import { USER_STATUS_META, userFormProps } from "../../user-options";
import { LockButton, ResetPasswordDialog, UserDialog } from "../user-actions";

export const metadata = { title: "Tài khoản" };

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("system.admin");
  const d = guardPage(() => getUser(ctx, id));
  const u = d.user, r = d.row;
  return (
    <>
      <PageHeader title={r.displayName} description={`Tài khoản ${r.username}`}
        actions={<div className="flex flex-wrap items-start gap-2">
          <UserDialog id={u.id} opts={userFormProps(userFormOptions(ctx, u.id))}
            defaults={{ username: u.username, displayName: u.displayName, role: u.role, scopeKey: scopeKey(u.scope), employeeId: u.employeeId ?? "" }} />
          <ResetPasswordDialog id={u.id} username={u.username} />
          <LockButton id={u.id} username={u.username} locked={u.status === "locked"} block={d.can.lockBlock} />
        </div>} />
      <p><Link className="text-sm text-accent-foreground hover:underline" href="/he-thong/nguoi-dung">← Danh sách người dùng</Link></p>
      <SectionCard title="Thông tin tài khoản">
        <DefinitionList items={[
          { label: "Trạng thái", value: <StatusChip {...USER_STATUS_META[r.status]} /> },
          { label: "Tên đăng nhập", value: r.username, mono: true },
          { label: "Vai trò", value: <Link className="text-accent-foreground hover:underline" href={`/he-thong/vai-tro#${u.role}`}>{r.roleLabel}</Link> },
          { label: "Phạm vi", value: r.scopeLabel },
          { label: "Nhân viên", value: r.employee ? <Link className="text-accent-foreground hover:underline" href={`/nhan-su/${r.employee.id}`}>{r.employee.code} · {r.employee.name}</Link> : "Không gắn" },
          { label: "Đăng nhập gần nhất", value: r.lastLoginAt ? formatDateTime(r.lastLoginAt) : "Chưa đăng nhập" },
        ]} />
      </SectionCard>
      <SectionCard title="Nhật ký tài khoản" description="Tạo, sửa, khóa và mở khóa. Xem đủ ở Audit log.">
        <ActivityTimeline entries={d.activity} users={d.userNames} />
      </SectionCard>
    </>
  );
}
