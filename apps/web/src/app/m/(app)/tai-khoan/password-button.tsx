"use client";

import { useState } from "react";
import { ChevronRight, KeyRound } from "lucide-react";
import { ChangePasswordDialog } from "@/components/auth/change-password-dialog";

export function PasswordButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="surface-frame flex min-h-12 w-full items-center justify-between px-4 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="flex items-center gap-2"><KeyRound aria-hidden className="size-4 text-muted-foreground" />Đổi mật khẩu</span>
        <ChevronRight aria-hidden className="size-4" />
      </button>
      <ChangePasswordDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
