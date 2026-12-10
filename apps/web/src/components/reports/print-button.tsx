"use client";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Tải PDF" }: { label?: string }) {
  return <Button variant="outline" className="no-print" onClick={() => window.print()}><Download aria-hidden className="size-4" />{label}</Button>;
}
