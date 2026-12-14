"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { changeOwnPasswordAction } from "@/app/dang-nhap/actions";
import { Field } from "@/components/patterns/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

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
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) resetPw(); }}>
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
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>Hủy</Button>
            <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Lưu mật khẩu</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
