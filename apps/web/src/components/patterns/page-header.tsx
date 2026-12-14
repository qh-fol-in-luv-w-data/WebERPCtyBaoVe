/** Module khách chưa yêu cầu (R8–R10): mỗi màn phải nói rõ ngay dưới tiêu đề (spec Đợt 3 §2.1) */
export const PROPOSED_NOTE = "Module đề xuất – khách hàng chưa yêu cầu.";

export function PageHeader({ title, description, actions, proposed }: { title: string; description?: string; actions?: React.ReactNode; proposed?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-title">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        {proposed && <p className="mt-1 text-[13px] text-muted-foreground">{PROPOSED_NOTE}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
