"use client";
import { useEffect, useRef, useState } from "react";
import { useFormState, useWatch, type Control, type FieldValues } from "react-hook-form";
import { Check, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** fields: tên trường (hoặc tiền tố như "family") thuộc nhóm; required: tên đầy đủ các trường bắt buộc hiện có */
export interface FormSectionDef { id: string; title: string; fields: string[]; required: string[] }
export type SectionState = "done" | "error" | "idle";
export interface SectionStatus { state: SectionState; errorCount: number; missing: number }

const at = (obj: unknown, path: string): unknown => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
const isEmpty = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");
function countErrors(node: unknown): number {
  if (!node || typeof node !== "object") return 0;
  if ("message" in node && typeof (node as { message?: unknown }).message === "string") return 1;
  return Object.values(node).reduce<number>((n, v) => n + countErrors(v), 0);
}

/** Trạng thái từng nhóm (spec 4.1): có lỗi → error; có trường bắt buộc và tất cả đã có giá trị → done.
 *  Nhóm không có trường bắt buộc nào (Trình độ, Chứng chỉ NVBV…) giữ idle: không tự hiện ✓ khi chưa nhập gì. */
export function sectionStatuses(sections: FormSectionDef[], values: unknown, errors: unknown): Record<string, SectionStatus> {
  return Object.fromEntries(sections.map((s) => {
    const errorCount = s.fields.reduce((n, f) => n + countErrors(at(errors, f)), 0);
    const missing = s.required.filter((f) => isEmpty(at(values, f))).length;
    return [s.id, { state: errorCount > 0 ? "error" : s.required.length > 0 && missing === 0 ? "done" : "idle", errorCount, missing }];
  }));
}

export function useSectionStatuses(sections: FormSectionDef[], control: Control<FieldValues>) {
  const values = useWatch({ control });
  const { errors } = useFormState({ control });
  return sectionStatuses(sections, values, errors);
}

/** Dòng trạng thái của thanh lưu dính đáy (spec 4.1) */
export function remainingSummary(statuses: Record<string, SectionStatus>): string {
  const list = Object.values(statuses);
  const missing = list.reduce((n, s) => n + s.missing, 0);
  const errors = list.reduce((n, s) => n + s.errorCount, 0);
  return `Còn ${missing} trường bắt buộc · ${errors} lỗi`;
}

/** focusSignal: form tăng số này sau khi gắn lỗi server vào trường; nút nhóm lỗi đầu tiên nhận focus một lần khi lỗi đã hiện */
export function FormSectionNav({ sections, control, focusSignal = 0 }: { sections: FormSectionDef[]; control: Control<FieldValues>; focusSignal?: number }) {
  const statuses = useSectionStatuses(sections, control);
  const { submitCount } = useFormState({ control });
  const [current, setCurrent] = useState(sections[0]?.id);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const handledSubmit = useRef(0);
  const handledSignal = useRef(0);
  const firstError = sections.find((s) => statuses[s.id]!.state === "error")?.id;

  // Sau mỗi lần bấm lưu còn lỗi : focus nút nhóm lỗi đầu tiên, một lần. Mỗi lần bấm lưu chỉ xét một lần để lỗi hiện khi gõ về sau không giành focus của ô đang nhập
  useEffect(() => {
    if (submitCount > handledSubmit.current) {
      handledSubmit.current = submitCount;
      if (firstError) buttons.current[firstError]?.focus();
    }
  }, [submitCount, firstError]);

  // Lỗi trường do server trả về: form báo bằng focusSignal (không dựa vào submitCount)
  useEffect(() => {
    if (focusSignal > handledSignal.current && firstError) {
      handledSignal.current = focusSignal;
      buttons.current[firstError]?.focus();
    }
  }, [focusSignal, firstError]);

  // "Đang xem" theo vị trí cuộn. Trình duyệt chỉ gửi các entry vừa đổi, nên giữ bảng nhóm đang hiện qua các lần gọi
  // và chọn nhóm đầu tiên (theo thứ tự trên form) còn hiện. Observer chỉ dựng lại khi danh sách id nhóm đổi.
  const sectionIds = sections.map((s) => s.id).join("|");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const ids = sectionIds.split("|");
    const visible = new Set<string>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) { if (e.isIntersecting) visible.add(e.target.id); else visible.delete(e.target.id); }
      const top = ids.find((id) => visible.has(id));
      if (top) setCurrent(top);
    }, { rootMargin: "-120px 0px -60% 0px" });
    for (const id of ids) { const el = document.getElementById(id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [sectionIds]);

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById(`${id}-tieu-de`)?.focus({ preventScroll: true });
    setCurrent(id);
  };

  return (
    <nav aria-label="Các nhóm thông tin" className="sticky top-[52px] z-10 -mx-4 border-y bg-card md:-mx-6">
      <ul className="flex gap-1 overflow-x-auto px-4 py-2 md:px-6">
        {sections.map((s) => {
          const st = statuses[s.id]!;
          const isCurrent = current === s.id;
          return (
            <li key={s.id} className="shrink-0">
              <button type="button" ref={(el) => { buttons.current[s.id] = el; }} onClick={() => go(s.id)}
                aria-label={st.state === "error" ? `${s.title}, ${st.errorCount} lỗi` : st.state === "done" ? `${s.title}, đã xong` : undefined}
                aria-current={isCurrent ? "true" : undefined} data-state={st.state}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  st.state === "error" ? "bg-danger-bg font-medium text-danger-fg"
                    : isCurrent ? "bg-accent font-semibold text-accent-foreground"
                    : st.state === "done" ? "text-status-on-time-mark" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                {st.state === "error" ? <CircleAlert aria-hidden className="size-3.5" /> : st.state === "done" ? <Check aria-hidden className="size-3.5 text-status-on-time-mark" /> : null}
                <span>{s.title}</span>
                {st.state === "error" && <span> · {st.errorCount} lỗi</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
