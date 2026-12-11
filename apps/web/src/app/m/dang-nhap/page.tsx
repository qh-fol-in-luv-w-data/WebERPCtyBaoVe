import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { can, ROLE_LABEL } from "@/lib/domain/permissions";
import { getDb } from "@/lib/mock/store";
import { mobileLogin } from "../actions";

export const metadata: Metadata = { title: "Đăng nhập app tuần tra" };
export const dynamic = "force-dynamic";

export default function MobileLoginPage() {
  const db = getDb();
  const users = db.users.filter((u) => can(u, "patrol.submit") && u.scope.type === "site");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-sidebar text-sidebar-primary"><ShieldCheck aria-hidden className="size-6" /></span>
        <div>
          <h1 className="text-xl font-semibold">App tuần tra</h1>
          <p className="text-sm text-muted-foreground">Bản demo – chọn tài khoản bảo vệ hoặc chỉ huy. Dữ liệu là dữ liệu giả.</p>
        </div>
      </div>
      <form action={mobileLogin} className="grid gap-3">
        {users.map((u) => {
          const site = u.scope.type === "site" ? db.sites.find((s) => s.id === u.scope.siteId) : undefined;
          return (
            <button key={u.id} name="userId" value={u.id} type="submit"
              className="flex min-h-14 items-center justify-between rounded-xl border bg-card px-4 py-3 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <span><span className="block font-medium">{u.displayName}</span><span className="block text-sm text-muted-foreground">{ROLE_LABEL[u.role]} · {site?.name}</span></span>
              <span className="text-sm text-accent-foreground">Vào</span>
            </button>
          );
        })}
      </form>
    </main>
  );
}
