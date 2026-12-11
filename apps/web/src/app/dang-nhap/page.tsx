import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { getDb } from "@/lib/mock/store";
import { loginAs } from "./actions";

export const metadata: Metadata = { title: "Đăng nhập" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const users = getDb().users;
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-lg bg-sidebar text-sidebar-primary"><ShieldCheck aria-hidden className="size-5" /></span>
        <div>
          <h1 className="text-xl font-semibold">Đăng nhập bản demo</h1>
          <p className="text-sm text-muted-foreground">Chọn một tài khoản để xem hệ thống theo vai trò. Toàn bộ dữ liệu là dữ liệu giả.</p>
        </div>
      </div>
      <form action={loginAs} className="grid gap-2">
        {users.map((u) => (
          <button key={u.id} name="userId" value={u.id} type="submit"
            className="flex items-center justify-between rounded-lg border bg-card px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <span>
              <span className="block font-medium">{u.displayName}</span>
              <span className="block text-sm text-muted-foreground">{ROLE_LABEL[u.role]} · {u.username}</span>
            </span>
            <span className="text-sm text-accent-foreground">Vào</span>
          </button>
        ))}
      </form>
    </main>
  );
}
