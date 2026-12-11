"use client";
import { LogOut, Repeat, SunMoon } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { logout } from "@/app/dang-nhap/actions";

export function UserMenu({ name, roleLabel }: { name: string; roleLabel: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";
  return (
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
        <DropdownMenuItem asChild><Link href="/dang-nhap"><Repeat aria-hidden />Đổi vai trò demo</Link></DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><SunMoon aria-hidden />Đổi giao diện sáng/tối</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => { void logout(); }}><LogOut aria-hidden />Đăng xuất</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
