"use client";
import { ChevronDown, CircleUserRound, LogOut, Repeat } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { logout } from "@/app/dang-nhap/actions";

export function UserMenu({ name, roleLabel }: { name: string; roleLabel: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Tài khoản: ${name}`} className="size-10 shrink-0 gap-2 px-0 md:h-8 md:w-auto md:px-3" data-testid="user-menu">
          <CircleUserRound aria-hidden className="size-5 md:hidden" />
          <span data-testid="current-user" className="hidden max-w-[10rem] truncate md:inline">{name}</span>
          <ChevronDown aria-hidden className="hidden size-4 md:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal"><span className="block font-medium">{name}</span><span className="text-xs text-muted-foreground">{roleLabel}</span></DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/dang-nhap"><Repeat aria-hidden />Đổi vai trò demo</Link></DropdownMenuItem>
        <DropdownMenuItem onSelect={() => { void logout(); }}><LogOut aria-hidden />Đăng xuất</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
