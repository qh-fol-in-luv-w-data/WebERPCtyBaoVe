"use client";
import { useState, useTransition } from "react";
import { KeyRound, Loader2, LogOut, Repeat, SunMoon } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/patterns/field";
import { Input } from "@/components/ui/input";
import { changeOwnPasswordAction, logout } from "@/app/dang-nhap/actions";

export function UserMenu({ name, roleLabel }: { name: string; roleLabel: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";

  const resetPw = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setErrors({});
  };

  const submitPw = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await changeOwnPasswordAction({ currentPassword, newPassword, confirmPassword });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? { _: res.error });
        return;
      }
      toast.success("Đã đổi mật khẩu.");
      resetPw();
      setPwOpen(false);
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`Tài khoản: ${name}`} data-testid="user-menu"
            className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
            <span aria-hidden>{initial}</span><span data-testid="current-user" className="sr-only">{name}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="font-normal"><span className="block font-medium">{name}</span><span className="text-xs text-muted-foreground">{roleLabel}</span></DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => { resetPw(); setPwOpen(true); }}><KeyRound aria-hidden />Đổi mật khẩu</DropdownMenuItem>
          <DropdownMenuItem asChild><Link href="/dang-nhap"><Repeat aria-hidden />Đổi tài khoản</Link></DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><SunMoon aria-hidden />Đổi giao diện sáng/tối</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { void logout(); }}><LogOut aria-hidden />Đăng xuất</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={pwOpen} onOpenChange={(o) => { setPwOpen(o); if (!o) resetPw(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đổi mật khẩu</DialogTitle>
            <DialogDescription>Mật khẩu mới tối thiểu 8 ký tự. Áp dụng cho lần đăng nhập kế tiếp.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitPw} className="space-y-4" noValidate>
            <Field label="Mật khẩu hiện tại" htmlFor="pw-current" required error={errors.currentPassword}>
              <Input id="pw-current" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </Field>
            <Field label="Mật khẩu mới" htmlFor="pw-new" required error={errors.newPassword}>
              <Input id="pw-new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </Field>
            <Field label="Nhập lại mật khẩu mới" htmlFor="pw-confirm" required error={errors.confirmPassword}>
              <Input id="pw-confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </Field>
            {errors._ && <p role="alert" className="text-sm text-destructive">{errors._}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setPwOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Lưu mật khẩu</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
