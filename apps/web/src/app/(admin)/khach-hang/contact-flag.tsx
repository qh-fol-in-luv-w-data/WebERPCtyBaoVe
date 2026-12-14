"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleContactFlagAction } from "./actions";

/** Cờ nhận của người liên hệ: bấm là lưu ngay */
export function ContactFlag({ customerId, contactId, flag, checked, label, disabled }: { customerId: string; contactId: string; flag: "receiveDailyReport" | "receiveSurvey"; checked: boolean; label: string; disabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (disabled) return <>{checked ? "Có" : "Không"}</>;
  return <input type="checkbox" className="size-5 accent-primary" aria-label={label} checked={checked} disabled={pending} onChange={() => start(async () => {
    const res = await toggleContactFlagAction(customerId, contactId, flag);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(`${res.data.value ? "Đã bật" : "Đã tắt"}: ${label}`);
    router.refresh();
  })} />;
}
