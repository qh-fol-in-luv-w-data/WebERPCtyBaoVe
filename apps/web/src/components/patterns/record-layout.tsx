"use client";
import { parseAsString, useQueryState } from "nuqs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AuditEntry, ID } from "@/lib/domain/types";
import { ActivityTimeline } from "./activity-timeline";

export interface RecordTab { value: string; label: string; content: React.ReactNode }

export function RecordHeader(props: { title: string; subtitle?: React.ReactNode; avatar?: React.ReactNode; chips?: React.ReactNode; meta?: { label: string; value: React.ReactNode }[]; actions?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-4">
        {props.avatar}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight">{props.title}</h1>
          {props.subtitle && <div className="mt-0.5 text-sm text-muted-foreground">{props.subtitle}</div>}
          {props.chips && <div className="mt-2 flex flex-wrap gap-1.5">{props.chips}</div>}
        </div>
        {props.actions && <div className="flex flex-wrap gap-2">{props.actions}</div>}
      </div>
      {props.meta && props.meta.length > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-t pt-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {props.meta.map((m) => (<div key={m.label} className="min-w-0"><dt className="text-xs text-muted-foreground">{m.label}</dt><dd className="truncate font-medium">{m.value}</dd></div>))}
        </dl>
      )}
    </div>
  );
}

export function RecordLayout({ header, tabs, activity, users, defaultTab }: { header: React.ReactNode; tabs: RecordTab[]; activity: AuditEntry[]; users: Record<ID, string>; defaultTab?: string }) {
  const first = defaultTab ?? tabs[0]?.value ?? "";
  const [tab, setTab] = useQueryState("tab", parseAsString.withDefault(first).withOptions({ history: "replace", shallow: true }));
  const allTabs: RecordTab[] = [...tabs, { value: "hoat-dong", label: "Hoạt động", content: <ActivityTimeline entries={activity} users={users} /> }];
  const valid = allTabs.some((t) => t.value === tab) ? tab : first;
  return (
    <div className="space-y-4">
      {header}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Tabs value={valid} onValueChange={(v) => void setTab(v === first ? null : v)} className="min-w-0">
          <TabsList className="h-auto w-full justify-start overflow-x-auto">
            {allTabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className={t.value === "hoat-dong" ? "xl:hidden" : undefined}>{t.label}</TabsTrigger>
            ))}
          </TabsList>
          {allTabs.map((t) => <TabsContent key={t.value} value={t.value} className="mt-4 space-y-4">{t.content}</TabsContent>)}
        </Tabs>
        <aside aria-label="Hoạt động" className="hidden xl:block">
          <div className="sticky top-20 rounded-xl border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold">Hoạt động</h2>
            <ActivityTimeline entries={activity} users={users} />
          </div>
        </aside>
      </div>
    </div>
  );
}
