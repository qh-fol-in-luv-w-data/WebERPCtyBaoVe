import { cn } from "@/lib/utils";
import { TONE_SHAPE, toneClasses, type MarkShape, type Tone } from "./status-config";

const SHAPES: Record<MarkShape, React.ReactNode> = {
  dot: <circle cx="4.5" cy="4.5" r="4.5" fill="currentColor" />,
  half: (<><circle cx="4.5" cy="4.5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M4.5 0.75a3.75 3.75 0 0 1 0 7.5z" fill="currentColor" /></>),
  x: <path d="M1.5 1.5l6 6M7.5 1.5l-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  triangle: <path d="M4.5 0.5L8.75 8.25H0.25z" fill="currentColor" />,
  "dashed-ring": <circle cx="4.5" cy="4.5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 1.6" />,
  ring: <circle cx="4.5" cy="4.5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" />,
};

/** Dấu hình 9×9px đứng trước chữ trạng thái (spec 2.1). Luôn aria-hidden: chữ bên cạnh mang nghĩa. */
export function StatusMark({ tone, className }: { tone: Tone; className?: string }) {
  const shape = TONE_SHAPE[tone];
  return (
    <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true" focusable="false" data-shape={shape}
      className={cn("shrink-0", toneClasses(tone).mark, className)}>
      {SHAPES[shape]}
    </svg>
  );
}
