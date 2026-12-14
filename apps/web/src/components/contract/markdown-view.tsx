import { Fragment } from "react";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { parseMarkdown, type Inline, type MdBlock } from "@/lib/domain/markdown";
import { cn } from "@/lib/utils";

const PLACEHOLDER_RE = /(\{\{\s*[a-z0-9_]+\s*\}\})/g;
const NUMERIC_CELL_RE = /^[\d.,]+(?:\s*(?:đ|₫|vnđ|vnd|%))?$/i;

function renderPlaceholders(text: string): React.ReactNode {
  if (!text.includes("{{")) return text;
  const parts = text.split(PLACEHOLDER_RE);
  return parts.map((part, idx) =>
    idx % 2 === 1
      ? <code key={idx} className="rounded bg-warning-bg px-1 py-0.5 font-mono text-[12px] text-warning-fg">{part}</code>
      : <Fragment key={idx}>{part}</Fragment>,
  );
}

/** Vẽ chữ trong khối: React tự thoát ký tự, nên "<script>" trong văn bản chỉ hiện như chữ */
function InlineView({ items }: { items: Inline[] }) {
  return (
    <>
      {items.map((x, k) => {
        if ("br" in x) return <br key={k} />;
        let node: React.ReactNode = renderPlaceholders(x.text);
        if (x.i) node = <em className="italic">{node}</em>;
        if (x.b) node = <strong className="font-semibold">{node}</strong>;
        return <Fragment key={k}>{node}</Fragment>;
      })}
    </>
  );
}
const plain = (items: Inline[]) => items.map((x) => ("br" in x ? " " : x.text)).join("").trim();

/** Danh sách lồng theo cấp lùi (ul hoặc ol): gom các mục liền sau có cấp lớn hơn thành danh sách con */
function ListView({ items, ordered = false, level = 0 }: { items: { level: number; content: Inline[] }[]; ordered?: boolean; level?: number }) {
  const out: React.ReactNode[] = [];
  for (let k = 0; k < items.length; k++) {
    const it = items[k]!;
    const children: typeof items = [];
    while (k + 1 < items.length && items[k + 1]!.level > it.level) children.push(items[++k]!);
    out.push(
      <li key={k} className="leading-7">
        <InlineView items={it.content} />
        {children.length > 0 && <ListView items={children} ordered={ordered} level={level + 1} />}
      </li>,
    );
  }
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={cn(ordered ? "list-decimal" : "list-disc", "space-y-1.5 pl-6 text-[15px]", level > 0 && (ordered ? "mt-1.5" : "mt-1.5 list-[circle]"))}>
      {out}
    </Tag>
  );
}

function Block({ b, index }: { b: MdBlock; index: number }) {
  switch (b.t) {
    case "hr":
      return <hr className="my-5 border-border" />;
    case "h": {
      if (b.level === 1) return <h2 className="pb-1 text-center text-xl font-bold tracking-tight uppercase">{<InlineView items={b.content} />}</h2>;
      if (b.level === 2) return <h3 className="border-b border-border/60 pt-4 pb-1 text-base font-semibold tracking-tight">{<InlineView items={b.content} />}</h3>;
      return <h4 className="pt-2 text-[15px] font-semibold">{<InlineView items={b.content} />}</h4>;
    }
    case "p": {
      const txt = plain(b.content);
      const isNation = /^CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM$/i.test(txt);
      const isMotto = /^Độc lập\s*[-–]\s*Tự do\s*[-–]\s*Hạnh phúc$/i.test(txt);
      const isContractNo = /^Số(?:\s+hợp\s+đồng|\s+HĐ)?\s*[:.]/i.test(txt) && txt.length <= 60;
      if (isNation) return <p className="text-center text-[13px] font-bold tracking-wide uppercase"><InlineView items={b.content} /></p>;
      if (isMotto) return <p className="mx-auto w-fit border-b border-foreground/60 pb-0.5 text-center text-[13px] font-semibold"><InlineView items={b.content} /></p>;
      return <p className={cn("text-[15px] leading-7", isContractNo && "text-center font-medium text-muted-foreground")}><InlineView items={b.content} /></p>;
    }
    case "ul":
      return <ListView items={b.items} />;
    case "ol":
      return <ListView items={b.items} ordered />;
    case "table":
      return (
        <div className="surface-frame overflow-x-auto">
          <Table>
            <TableCaption className="sr-only">{`Bảng ${index + 1}: ${b.head.map(plain).join(", ")}`}</TableCaption>
            <TableHeader className="bg-muted/50">
              <TableRow>{b.head.map((c, k) => <TableHead key={k} className="whitespace-nowrap font-semibold"><InlineView items={c} /></TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {b.rows.map((r, i) => (
                <TableRow key={i}>
                  {r.map((c, k) => {
                    const num = NUMERIC_CELL_RE.test(plain(c));
                    return <TableCell key={k} className={cn("align-top whitespace-normal", num && "text-right tabular-nums whitespace-nowrap")}><InlineView items={c} /></TableCell>;
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      );
  }
}

/** Văn bản hợp đồng dạng Markdown (H1, H5). Không dùng HTML thô: mọi khối vẽ bằng component */
export function MarkdownView({ markdown, className, paper }: { markdown: string; className?: string; paper?: boolean }) {
  const blocks = parseMarkdown(markdown);
  if (blocks.length === 0) return <p className="text-sm text-muted-foreground">Văn bản trống.</p>;
  return (
    <div
      data-testid="van-ban"
      className={cn(
        "space-y-3 text-sm",
        paper && "rounded-lg border border-border bg-card px-5 py-6 shadow-xs sm:px-9 sm:py-8 print:border-0 print:px-0 print:py-0 print:shadow-none",
        className,
      )}
    >
      {blocks.map((b, k) => <Block key={k} b={b} index={k} />)}
    </div>
  );
}
