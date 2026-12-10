import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function SimpleTable({ caption, columns, rows, empty }: { caption: string; columns: string[]; rows: { key: string; cells: React.ReactNode[] }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring">
      <Table>
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader><TableRow>{columns.map((c) => <TableHead key={c} className="whitespace-nowrap">{c}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((r) => <TableRow key={r.key}>{r.cells.map((c, i) => <TableCell key={i} className="align-top">{c}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </div>
  );
}
