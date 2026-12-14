import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Field } from "@/components/patterns/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginAs } from "./actions";

export const metadata: Metadata = { title: "Đăng nhập" };
export const dynamic = "force-dynamic";

const LOGIN_ERRORS: Record<string, string> = {
  thieu: "Nhập đầy đủ tên đăng nhập và mật khẩu.",
  sai: "Tên đăng nhập hoặc mật khẩu không đúng.",
  khoa: "Tài khoản đã bị khóa. Liên hệ quản trị.",
  gioihan: "Thử đăng nhập sai quá nhiều lần. Đợi 15 phút rồi thử lại.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const { loi } = await searchParams;
  const errorMessage = loi ? LOGIN_ERRORS[loi] : undefined;
  return (
    <main className="min-h-dvh bg-background px-4 pb-10">
      <div className="surface-frame mx-auto mt-[10vh] w-full max-w-[400px] space-y-5 p-6">
        <div className="space-y-2">
          <ShieldCheck aria-hidden className="size-6 text-primary" />
          <h1 className="text-title">Đăng nhập</h1>
          <p className="text-sm text-muted-foreground">Nhập tên đăng nhập và mật khẩu để truy cập hệ thống.</p>
        </div>
        {errorMessage && (
          <p role="alert" className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </p>
        )}
        <form action={loginAs} className="space-y-4">
          <Field label="Tên đăng nhập" htmlFor="login-username" required>
            <Input
              id="login-username"
              name="username"
              autoComplete="username"
              placeholder="Nhập tên đăng nhập"
              required
            />
          </Field>
          <Field label="Mật khẩu" htmlFor="login-password" required>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              required
            />
          </Field>
          <Button type="submit" className="w-full">Đăng nhập</Button>
        </form>
      </div>
    </main>
  );
}
