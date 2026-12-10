"use client";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { formatPercent } from "@/lib/domain/format";

export function ComplianceChart({ data, label = "Tuân thủ tuần tra hôm qua theo mục tiêu" }: { data: { name: string; compliance: number | null }[]; label?: string }) {
  const rows = data.map((d) => ({ name: d.name.replace(" (demo)", ""), value: d.compliance ?? 0, label: formatPercent(d.compliance) }));
  return (
    <div>
      <div role="img" aria-label={label} style={{ height: Math.max(160, rows.length * 44) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 48, top: 4, bottom: 4 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} stroke="var(--muted-foreground)" fontSize={12} />
            <YAxis type="category" dataKey="name" width={150} stroke="var(--muted-foreground)" fontSize={12} />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="label" position="right" fill="var(--foreground)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only" aria-label="Tuân thủ theo mục tiêu">
        <thead><tr><th>Mục tiêu</th><th>Tuân thủ</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.name}><td>{d.name}</td><td>{formatPercent(d.compliance)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
