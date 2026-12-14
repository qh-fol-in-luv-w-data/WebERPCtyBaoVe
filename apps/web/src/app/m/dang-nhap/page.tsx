import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { can, ROLE_LABEL } from "@/lib/domain/permissions";
import { getDb } from "@/lib/mock/store";
import { mobileLogin } from "../actions";

export const metadata: Metadata = { title: "Đăng nhập app tuần tra" };
export const dynamic = "force-dynamic";

export default async function MobileLoginPage({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const { loi } = await searchParams;
  const db = getDb();
  const users = db.users.filter((u) => can(u, "patrol.submit") && u.scope.type === "site");
  return (
    <main className="min-h-dvh bg-background px-4 pb-10">
      <div className="surface-frame mx-auto mt-[10vh] w-full max-w-[400px] space-y-5 p-6">
        <div className="space-y-2">
          <ShieldCheck aria-hidden className="size-6 text-primary" />
          <h1 className="text-title">App tuần tra</h1>
          <p className="text-sm text-muted-foreground">Bản demo – chọn tài khoản bảo vệ hoặc chỉ huy. Dữ liệu là dữ liệu giả.</p>
        </div>
        {loi === "khoa" && <p role="alert" className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">Tài khoản đã bị khóa. Liên hệ quản trị.</p>}
        <form action={mobileLogin} className="grid gap-2">
          {users.map((u) => {
            const site = u.scope.type === "site" ? db.sites.find((s) => s.id === u.scope.siteId) : undefined;
            return (
              <button key={u.id} name="userId" value={u.id} type="submit"
                className="relative flex min-h-12 w-full flex-col items-start rounded-md border px-3 py-2 pr-12 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none">
                <span className="text-sm font-semibold">{u.displayName}</span>
                <span className="text-xs text-muted-foreground">{ROLE_LABEL[u.role]} · {site?.name}</span>
                <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-accent-foreground">{u.status === "locked" ? "Đã khóa" : "Vào"}</span>
              </button>
            );
          })}
        </form>
      </div>
    </main>
  );
}
