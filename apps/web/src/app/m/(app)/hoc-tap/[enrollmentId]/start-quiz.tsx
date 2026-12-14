"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startAttemptAction } from "../actions";

export function StartQuiz({ enrollmentId, label }: { enrollmentId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button className="h-14 w-full text-base" disabled={pending} onClick={() => start(async () => {
      const res = await startAttemptAction(enrollmentId);
      if (!res.ok) { toast.error(res.error); return; }
      router.push(`/m/hoc-tap/${enrollmentId}/kiem-tra`);
    })}>{label}</Button>
  );
}
