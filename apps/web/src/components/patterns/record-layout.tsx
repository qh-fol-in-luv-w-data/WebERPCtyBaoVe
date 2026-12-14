"use client";
import { parseAsString, useQueryState } from "nuqs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AuditEntry, ID } from "@/lib/domain/types";
import { ActivityTimeline } from "./activity-timeline";
import { StatTiles, type StatTileData } from "./stat-tile";

export interface RecordTab { value: string; label: string; content: React.ReactNode }

export function RecordHeader(props: { title: string; subtitle?: React.ReactNode; avatar?: React.ReactNode; chips?: React.ReactNode; stats?: StatTileData[]; actions?: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-4">
        {props.avatar}
        <div className="min-w-0 flex-1">
          <h1 className="text-title">{props.title}</h1>
          {props.subtitle && <div className="mt-1 text-sm text-muted-foreground">{props.subtitle}</div>}
          {props.chips && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">{props.chips}</div>}
        </div>
        {props.actions && <div className="flex flex-wrap gap-2">{props.actions}</div>}
      </div>
      {props.stats && <StatTiles items={props.stats} />}
    </div>
  );
}

/** activity null = người xem không được xem nhật ký: bỏ cả tab lẫn cột Hoạt động */
export function RecordLayout({ header, tabs, activity, users, defaultTab }: { header: React.ReactNode; tabs: RecordTab[]; activity: AuditEntry[] | null; users: Record<ID, string>; defaultTab?: string }) {
  const first = defaultTab ?? tabs[0]?.value ?? "";
  const [tab, setTab] = useQueryState("tab", parseAsString.withDefault(first).withOptions({ history: "replace", shallow: true }));
  const allTabs: RecordTab[] = activity === null ? tabs : [...tabs, { value: "hoat-dong", label: "Hoạt động", content: <ActivityTimeline entries={activity} users={users} /> }];
  const valid = allTabs.some((t) => t.value === tab) ? tab : first;
  return (
    <div className="space-y-4">
      {header}
      <div className={activity === null ? undefined : "grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"}>
        <Tabs value={valid} onValueChange={(v) => void setTab(v === first ? null : v)} className="min-w-0">
          <TabsList>
            {allTabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className={t.value === "hoat-dong" ? "xl:hidden" : undefined}>{t.label}</TabsTrigger>
            ))}
          </TabsList>
          {allTabs.map((t) => <TabsContent key={t.value} value={t.value} className="mt-4 space-y-4">{t.content}</TabsContent>)}
        </Tabs>
        {activity !== null && <aside aria-label="Hoạt động" className="hidden xl:block">
          <div className="sticky top-20 border-l pl-5">
            <h2 className="mb-3 text-[13px] font-semibold">Hoạt động</h2>
            <ActivityTimeline entries={activity} users={users} />
          </div>
        </aside>}
      </div>
    </div>
  );
}
