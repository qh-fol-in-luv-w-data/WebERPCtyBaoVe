import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Không có quyền truy cập" };

export default function Forbidden() {
  return (
    <main className="min-h-dvh bg-background px-4 pb-10">
      <div className="surface-frame mx-auto mt-[10vh] w-full max-w-[400px] space-y-4 p-6">
        <Lock aria-hidden className="size-6 text-primary" />
        <h1 className="text-title">Bạn không có quyền xem trang này</h1>
        <p className="text-sm text-muted-foreground">Trang này nằm ngoài vai trò hoặc phạm vi dữ liệu của tài khoản. Liên hệ quản trị hệ thống nếu bạn cần quyền.</p>
        <Button asChild><Link href="/">Về trang chính</Link></Button>
      </div>
    </main>
  );
}
