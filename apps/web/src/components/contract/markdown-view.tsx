import { Fragment } from "react";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { parseMarkdown, type Inline, type MdBlock } from "@/lib/domain/markdown";
import { cn } from "@/lib/utils";

/** Vẽ chữ trong khối: React tự thoát ký tự, nên "<script>" trong văn bản chỉ hiện như chữ */
function InlineView({ items }: { items: Inline[] }) {
  return (
    <>
      {items.map((x, k) => {
        if ("br" in x) return <br key={k} />;
        let node: React.ReactNode = x.text;
        if (x.i) node = <em>{node}</em>;
        if (x.b) node = <strong className="font-semibold">{node}</strong>;
        return <Fragment key={k}>{node}</Fragment>;
      })}
    </>
  );
}
const plain = (items: Inline[]) => items.map((x) => ("br" in x ? " " : x.text)).join("").trim();

/** Danh sách lồng theo cấp lùi: gom các mục liền sau có cấp lớn hơn thành danh sách con */
function ListView({ items, level = 0 }: { items: { level: number; content: Inline[] }[]; level?: number }) {
  const out: React.ReactNode[] = [];
  for (let k = 0; k < items.length; k++) {
    const it = items[k]!;
    const children: typeof items = [];
    while (k + 1 < items.length && items[k + 1]!.level > it.level) children.push(items[++k]!);
    out.push(<li key={k}><InlineView items={it.content} />{children.length > 0 && <ListView items={children} level={level + 1} />}</li>);
  }
  return <ul className={cn("list-disc space-y-1 pl-6", level > 0 && "mt-1 list-[circle]")}>{out}</ul>;
}

function Block({ b, index }: { b: MdBlock; index: number }) {
  switch (b.t) {
    case "h": {
      if (b.level === 1) return <h2 className="text-center text-lg font-semibold uppercase">{<InlineView items={b.content} />}</h2>;
      if (b.level === 2) return <h3 className="pt-2 text-base font-semibold">{<InlineView items={b.content} />}</h3>;
      return <h4 className="font-semibold">{<InlineView items={b.content} />}</h4>;
    }
    case "p": return <p className="leading-relaxed"><InlineView items={b.content} /></p>;
    case "ul": return <ListView items={b.items} />;
    case "table": return (
      <div className="surface-frame overflow-x-auto">
        <Table>
          <TableCaption className="sr-only">{`Bảng ${index + 1}: ${b.head.map(plain).join(", ")}`}</TableCaption>
          <TableHeader><TableRow>{b.head.map((c, k) => <TableHead key={k} className="whitespace-nowrap"><InlineView items={c} /></TableHead>)}</TableRow></TableHeader>
          <TableBody>{b.rows.map((r, i) => <TableRow key={i}>{r.map((c, k) => <TableCell key={k} className="align-top"><InlineView items={c} /></TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </div>
    );
  }
}

/** Văn bản hợp đồng dạng Markdown (H1, H5). Không dùng HTML thô: mọi khối vẽ bằng component */
export function MarkdownView({ markdown, className }: { markdown: string; className?: string }) {
  const blocks = parseMarkdown(markdown);
  if (blocks.length === 0) return <p className="text-sm text-muted-foreground">Văn bản trống.</p>;
  return (
    <div data-testid="van-ban" className={cn("space-y-3 text-sm", className)}>
      {blocks.map((b, k) => <Block key={k} b={b} index={k} />)}
    </div>
  );
}
