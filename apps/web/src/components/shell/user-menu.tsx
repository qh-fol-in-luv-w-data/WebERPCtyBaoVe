"use client";
import { ChevronDown, LogOut, Repeat } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { logout } from "@/app/dang-nhap/actions";

export function UserMenu({ name, roleLabel }: { name: string; roleLabel: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-2" data-testid="user-menu">
          <span data-testid="current-user" className="max-w-[10rem] truncate">{name}</span>
          <ChevronDown aria-hidden className="size-4" />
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
