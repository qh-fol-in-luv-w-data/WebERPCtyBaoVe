import Link from "next/link";
import { formatDateTime } from "@/lib/domain/format";
import type { OutboxMessage } from "@/lib/domain/types";

/** Xem email trong hộp thư đi giả (Q18). Trang gọi phải kiểm quyền: linkPath mở được trang của khách hàng. */
export function OutboxPreview({ message, showLink = true }: { message: OutboxMessage; showLink?: boolean }) {
  return (
    <article aria-label={message.subject} data-testid="thu-di" className="surface-frame space-y-3 p-4">
      <header className="space-y-1 border-b pb-3">
        <p className="text-sm font-semibold">{message.subject}</p>
        <p className="text-[13px] text-muted-foreground">Gửi {message.toName} ({message.toAddress}) · {formatDateTime(message.createdAt)}</p>
      </header>
      <p className="text-sm whitespace-pre-line">{message.body}</p>
      {showLink && message.linkPath && <Link className="text-sm text-accent-foreground underline" href={message.linkPath} target="_blank" rel="noreferrer">Mở link trong thư</Link>}
      <p className="text-xs text-muted-foreground">Bản demo không gửi email thật. Thư chỉ lưu trong hệ thống.</p>
    </article>
  );
}
