import { QueueList } from "./queue-list";

export const metadata = { title: "Đồng bộ" };

export default function SyncPage() {
  return (<><h1 className="text-xl font-semibold">Đồng bộ</h1><p className="text-sm text-muted-foreground">Các lượt chụp lưu trên máy này. Lượt chờ gửi tự gửi khi có mạng.</p><QueueList /></>);
}
