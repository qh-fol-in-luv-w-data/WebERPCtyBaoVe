"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { completeLessonAction } from "../../../actions";

/** Đếm ngược chỉ để báo người học; server vẫn kiểm thời gian đọc (Q11) */
export function CompleteLesson({ enrollmentId, lessonId, waitSeconds }: { enrollmentId: string; lessonId: string; waitSeconds: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(waitSeconds);
  const [pending, start] = useTransition();
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [waiting]);
  return (
    <Button className="h-14 w-full text-base" disabled={waiting || pending} onClick={() => start(async () => {
      const res = await completeLessonAction(enrollmentId, lessonId);
      if (!res.ok) { toast.error(res.error); return; }
      toast.success("Đã học xong bài");
      router.push(res.data.nextLessonId ? `/m/hoc-tap/${enrollmentId}/bai/${res.data.nextLessonId}` : `/m/hoc-tap/${enrollmentId}`);
    })}>{waiting ? `Hoàn thành bài (còn ${left} giây)` : "Hoàn thành bài"}</Button>
  );
}
