import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Field } from "@/components/patterns/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mobileLogin } from "../actions";

export const metadata: Metadata = { title: "Đăng nhập app tuần tra" };
export const dynamic = "force-dynamic";

const MOBILE_LOGIN_ERRORS: Record<string, string> = {
  thieu: "Nhập đầy đủ tên đăng nhập và mật khẩu.",
  sai: "Tên đăng nhập hoặc mật khẩu không đúng.",
  khoa: "Tài khoản đã bị khóa. Liên hệ quản trị.",
  quyen: "Chỉ tài khoản bảo vệ hoặc chỉ huy mục tiêu mới dùng được app tuần tra.",
  gioihan: "Thử đăng nhập sai quá nhiều lần. Đợi 15 phút rồi thử lại.",
};

export default async function MobileLoginPage({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const { loi } = await searchParams;
  const errorMessage = loi ? MOBILE_LOGIN_ERRORS[loi] : undefined;
  return (
    <main className="min-h-dvh bg-background px-4 pb-10">
      <div className="surface-frame mx-auto mt-[10vh] w-full max-w-[400px] space-y-5 p-6">
        <div className="space-y-2">
          <ShieldCheck aria-hidden className="size-6 text-primary" />
          <h1 className="text-title">App tuần tra</h1>
          <p className="text-sm text-muted-foreground">Đăng nhập bằng tài khoản bảo vệ hoặc chỉ huy mục tiêu.</p>
        </div>
        {errorMessage && (
          <p role="alert" className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </p>
        )}
        <form action={mobileLogin} className="space-y-4">
          <Field label="Tên đăng nhập" htmlFor="m-login-username" required>
            <Input
              id="m-login-username"
              name="username"
              autoComplete="username"
              placeholder="Nhập tên đăng nhập"
              className="h-12"
              required
            />
          </Field>
          <Field label="Mật khẩu" htmlFor="m-login-password" required>
            <Input
              id="m-login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              className="h-12"
              required
            />
          </Field>
          <Button type="submit" className="min-h-12 w-full">Đăng nhập</Button>
        </form>
      </div>
    </main>
  );
}
