"use client";
import { useState } from "react";
import { KeyRound, LogOut, Repeat, Smartphone, SunMoon } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { logout } from "@/app/dang-nhap/actions";
import { ChangePasswordDialog } from "@/components/auth/change-password-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function UserMenu({ name, roleLabel, canMobile }: { name: string; roleLabel: string; canMobile?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [pwOpen, setPwOpen] = useState(false);
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";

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
          {canMobile && <DropdownMenuItem asChild><Link href="/m"><Smartphone aria-hidden />Giao diện thực địa</Link></DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => setPwOpen(true)}><KeyRound aria-hidden />Đổi mật khẩu</DropdownMenuItem>
          <DropdownMenuItem asChild><Link href="/dang-nhap"><Repeat aria-hidden />Đổi tài khoản</Link></DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><SunMoon aria-hidden />Đổi giao diện sáng/tối</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { void logout(); }}><LogOut aria-hidden />Đăng xuất</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </>
  );
}
