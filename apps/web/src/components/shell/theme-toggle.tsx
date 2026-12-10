"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button variant="ghost" size="icon" className="size-10 shrink-0 @4xl:size-8" aria-label="Đổi giao diện sáng/tối" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun aria-hidden className="size-4 dark:hidden" /><Moon aria-hidden className="hidden size-4 dark:block" />
    </Button>
  );
}
