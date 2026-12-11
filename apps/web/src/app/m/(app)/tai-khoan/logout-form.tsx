"use client";
import { useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useQueue } from "@/components/mobile/use-queue";

/** Còn lượt chụp chưa gửi → hỏi lại trước khi đăng xuất (cảnh báo, không chặn cứng) */
export function LogoutForm({ action }: { action: () => Promise<void> }) {
  const { pending, ready } = useQueue();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={action} className="pt-4">
      {/* Chưa đọc xong hàng đợi thì chưa biết còn lượt chờ hay không: khóa nút để không bỏ qua cảnh báo */}
      {!ready
        ? <Button type="button" variant="outline" className="h-12 w-full text-base" disabled><LogOut aria-hidden className="size-4" />Đăng xuất</Button>
        : pending > 0
        ? <Button type="button" variant="outline" className="h-12 w-full text-base" onClick={() => setOpen(true)}><LogOut aria-hidden className="size-4" />Đăng xuất</Button>
        : <Button type="submit" variant="outline" className="h-12 w-full text-base"><LogOut aria-hidden className="size-4" />Đăng xuất</Button>}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Còn lượt chụp chưa gửi</AlertDialogTitle>
            <AlertDialogDescription>Còn {pending} lượt chụp chưa gửi. Nếu đăng xuất, chúng sẽ được gửi khi bạn đăng nhập lại.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11">Ở lại</AlertDialogCancel>
            <AlertDialogAction className="h-11" onClick={() => formRef.current?.requestSubmit()}>Đăng xuất</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
