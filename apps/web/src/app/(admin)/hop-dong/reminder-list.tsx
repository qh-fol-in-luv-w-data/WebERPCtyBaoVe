import { SimpleTable } from "@/components/patterns/simple-table";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import type { ReminderRow } from "@/lib/data/contracts";
import { AcknowledgeButton } from "./contract-actions";

/** Nhắc hạn đã gửi của một hợp đồng (H7) */
export function ReminderList({ reminders, remindOn }: { reminders: ReminderRow[]; remindOn: string | null }) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{remindOn ? `Ngày nhắc: ${formatDate(remindOn)}. Thư nhắc ghi vào hộp thư đi khi mở trang Hợp đồng hoặc Tổng quan từ ngày đó.` : "Hợp đồng không thời hạn nên không có nhắc hạn."}</p>
      <SimpleTable caption="Nhắc hạn" columns={["Ngày nhắc", "Người nhận", "Đã gửi thư", "Xử lý"]} empty="Chưa có nhắc nào."
        rows={reminders.map((r) => ({ key: r.id, cells: [
          formatDate(r.remindOn), r.recipientName, r.sentAt ? formatDateTime(r.sentAt) : "—",
          r.acknowledgedAt ? `Đã xử lý ${formatDateTime(r.acknowledgedAt)}` : r.mine ? <AcknowledgeButton key="a" id={r.id} /> : "Chưa xử lý",
        ] }))} />
    </div>
  );
}
