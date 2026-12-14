"use client";
import { Download, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Xem trực tiếp bản scan (PDF hoặc ảnh) đã lưu trong hệ thống */
export function ScanViewer({ url, mime, title, fileName }: { url: string; mime: string; title: string; fileName: string }) {
  const isImage = mime.startsWith("image/");
  return (
    <div className="space-y-3" data-testid="trinh-xem-scan">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          <FileText aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate font-mono text-xs">{fileName}</span>
        </span>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden className="size-3.5" />Mở tab mới</a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={`${url}?tai=1`} download={fileName}><Download aria-hidden className="size-3.5" />Tải về</a>
          </Button>
        </div>
      </div>
      {isImage ? (
        <div className="flex justify-center rounded-md border bg-muted/20 p-3">
          {/* Tệp ảnh động theo phiên đọc từ API /api/hop-dong/tep/[id] */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={title} className="max-h-[75vh] w-auto rounded object-contain" />
        </div>
      ) : (
        <iframe src={url} title={title} className="h-[72vh] w-full rounded-md border bg-muted/20" />
      )}
    </div>
  );
}
