import Link from "next/link";
import { CircleCheck, CircleX, Flag } from "lucide-react";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { formatDateTime, formatTime } from "@/lib/domain/format";
import type { SlotDetail } from "@/lib/data/patrol";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-2"><h3 className="text-sm font-semibold tracking-tight">{title}</h3>{children}</section>;
}

export function SlotDetailView({ d }: { d: SlotDetail }) {
  const s = d.submission;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2"><StatusChip status={d.status} /><span className="text-[13px] text-muted-foreground">{d.site.name}</span></div>
      <Block title="Ảnh">
        {s ? <div className="grid grid-cols-2 gap-2">{s.photos.map((p, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh data URL/blob từ kho giả, không qua next/image
          <img key={i} src={p} alt={`Ảnh tuần tra ${d.point.name} ${i + 1}`} className="aspect-[4/3] w-full rounded-lg border object-cover" />
        ))}</div> : <p className="text-sm text-muted-foreground">Chưa có ảnh.</p>}
      </Block>
      <Block title="Checklist">
        <ul className="space-y-1 text-sm">{d.checklist.map((c, i) => (
          <li key={i} className="flex items-start gap-2">
            {c.result === "safe" ? <CircleCheck aria-hidden className="mt-0.5 size-4 text-status-on-time-fg" /> : c.result === "unsafe" ? <CircleX aria-hidden className="mt-0.5 size-4 text-status-missed-fg" /> : <span aria-hidden className="mt-0.5 size-4" />}
            <span>{c.content}<span className="sr-only">: {c.result === "safe" ? "an toàn" : c.result === "unsafe" ? "không an toàn" : "chưa kiểm"}</span></span>
          </li>
        ))}</ul>
      </Block>
      <Block title="Thời gian">
        <DefinitionList items={[
          { label: "Khung giờ", value: `${formatTime(d.slot.opensAt)}–${formatTime(d.slot.dueAt)} (ân hạn đến ${formatTime(d.slot.graceUntil)})` },
          { label: "Giờ thiết bị", value: s ? formatDateTime(s.capturedAt) : null },
          { label: "Giờ server nhận", value: s?.receivedAt ? formatDateTime(s.receivedAt) : s ? "Chưa nhận (chờ đồng bộ)" : null },
          { label: "Số ảnh tối thiểu", value: String(d.minPhotos) },
        ]} />
      </Block>
      <Block title="Người chụp">
        <DefinitionList items={[{ label: "Nhân viên", value: s ? `${s.employeeName} (${s.employeeCode})` : null }, { label: "Điểm", value: `${d.point.name} – ${d.point.code}` }]} />
      </Block>
      <Block title="Kiểm tra chống gian lận">
        <ul className="space-y-1 text-sm">
          <li>{s?.nearDuplicate ? <span className="inline-flex items-center gap-1 text-status-late-fg"><Flag aria-hidden className="size-4" />Ảnh gần giống ảnh đã nộp trước đó</span> : "Không phát hiện ảnh gần giống."}</li>
          <li>{s && s.driftMinutes !== null && Math.abs(s.driftMinutes) > 5 ? <span className="inline-flex items-center gap-1 text-status-late-fg"><Flag aria-hidden className="size-4" />Giờ server nhận chênh {s.driftMinutes} phút so với giờ thiết bị</span> : "Giờ thiết bị và giờ server khớp."}</li>
        </ul>
      </Block>
      <Block title="Sự cố liên quan">
        {d.incident ? <p className="text-sm"><Link className="text-accent-foreground underline" href={`/su-co?ma=${d.incident.id}`}>{d.incident.incidentType}</Link> – {d.incident.description}</p> : <p className="text-sm text-muted-foreground">Không có.</p>}
      </Block>
    </div>
  );
}
