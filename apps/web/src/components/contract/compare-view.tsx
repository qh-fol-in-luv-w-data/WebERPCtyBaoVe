"use client";
import { useState } from "react";
import { Columns2, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SiblingScanItem } from "@/lib/data/contracts";
import { cn } from "@/lib/utils";
import { MarkdownView } from "./markdown-view";
import { ScanViewer } from "./scan-viewer";

/** Hiển thị văn bản Markdown, cho phép bật đối chiếu song song với bản scan cùng hợp đồng */
export function ContractCompareView({ markdown, siblingScans }: { markdown: string; siblingScans: SiblingScanItem[] }) {
  const [comparing, setComparing] = useState(false);
  const [scanId, setScanId] = useState(siblingScans[0]?.id ?? "");
  const activeScan = siblingScans.find((s) => s.id === scanId) ?? siblingScans[0];

  return (
    <div className="space-y-4">
      {siblingScans.length > 0 && activeScan && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Có {siblingScans.length} bản scan đính kèm để đối chiếu</span>
            {siblingScans.length > 1 && comparing && (
              <select
                aria-label="Chọn bản scan đối chiếu"
                className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                value={activeScan.id}
                onChange={(e) => setScanId(e.target.value)}
              >
                {siblingScans.map((s) => (
                  <option key={s.id} value={s.id}>{s.title} · v{s.version} ({s.fileName})</option>
                ))}
              </select>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="ghost">
              <a href={activeScan.fileUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden className="size-3.5" />Mở bản scan</a>
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setComparing((v) => !v)}>
              {comparing ? <><X aria-hidden className="size-3.5" />Đóng đối chiếu</> : <><Columns2 aria-hidden className="size-3.5" />Đối chiếu bản scan</>}
            </Button>
          </div>
        </div>
      )}

      <div className={cn(comparing && activeScan ? "grid items-start gap-4 xl:grid-cols-2" : "")}>
        <MarkdownView markdown={markdown} paper className={comparing ? "min-w-0" : "mx-auto max-w-3xl"} />
        {comparing && activeScan && (
          <div className="min-w-0" data-testid="khung-doi-chieu">
            <ScanViewer url={activeScan.fileUrl} mime={activeScan.fileMime} title={`${activeScan.title} · v${activeScan.version}`} fileName={activeScan.fileName} />
          </div>
        )}
      </div>
    </div>
  );
}
