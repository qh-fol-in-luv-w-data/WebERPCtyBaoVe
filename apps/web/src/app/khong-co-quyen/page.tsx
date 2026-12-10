import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Không có quyền truy cập" };

export default function Forbidden() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Lock aria-hidden className="size-8 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Bạn không có quyền xem trang này</h1>
      <p className="text-sm text-muted-foreground">Trang này nằm ngoài vai trò hoặc phạm vi dữ liệu của tài khoản. Liên hệ quản trị hệ thống nếu bạn cần quyền.</p>
      <Button asChild><Link href="/">Về trang chính</Link></Button>
    </main>
  );
}
