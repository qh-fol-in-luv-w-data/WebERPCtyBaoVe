"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  flexRender, getCoreRowModel, getFacetedRowModel, getFacetedUniqueValues, getFilteredRowModel, getPaginationRowModel, getSortedRowModel,
  useReactTable, type ColumnDef, type ColumnFiltersState, type RowSelectionState, type SortingState, type VisibilityState,
} from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { FacetedFilter } from "./faceted-filter";
import { normalizeVi } from "./normalize";
import { SavedViews } from "./saved-views";
import { useTableUrlState } from "./use-table-url-state";
import { ViewOptions, type Density } from "./view-options";

export interface FacetConfig { columnId: string; title: string; options: { value: string; label: string }[] }
export interface DataTableProps<T> {
  tableId: string; data: T[]; columns: ColumnDef<T, unknown>[]; getRowId: (row: T) => string; getSearchText: (row: T) => string;
  searchPlaceholder: string; label?: string; facets?: FacetConfig[]; pageSize?: number;
  renderPreview?: (row: T) => React.ReactNode; previewTitle?: (row: T) => string;
  bulkActions?: (rows: T[], clear: () => void) => React.ReactNode; emptyState?: React.ReactNode; toolbarExtra?: React.ReactNode;
}

interface Prefs { hidden: VisibilityState; density: Density }

export function DataTable<T>(props: DataTableProps<T>) {
  const { tableId, data, getRowId, getSearchText, facets = [], pageSize = 20, renderPreview, bulkActions, label = "Bảng dữ liệu" } = props;
  const router = useRouter();
  const [url, setUrl] = useTableUrlState(facets.map((f) => f.columnId));
  const prefsKey = `dt:${tableId}:prefs`;
  const defaultPrefs: Prefs = { hidden: {}, density: "compact" };
  const [prefs, setPrefs] = useState<Prefs>(defaultPrefs);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  // Đọc sau khi mount để HTML server và client đầu tiên khớp nhau (tránh lệch hydration)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(prefsKey) ?? "{}") as Partial<Prefs>;
      setPrefs({ ...defaultPrefs, ...saved });
    } catch { /* dùng mặc định */ }
    setPrefsLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefsKey]);
  // Chỉ ghi sau khi đã đọc, để mặc định không đè lên lựa chọn đã lưu
  useEffect(() => {
    if (!prefsLoaded) return;
    try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch { /* bỏ qua */ }
  }, [prefs, prefsKey, prefsLoaded]);
  const [selection, setSelection] = useState<RowSelectionState>({});

  const q = String(url.q ?? "");
  // getRowId/getSearchText thường là hàm inline (đổi tham chiếu mỗi render) nên giữ bản mới nhất trong ref, memo chỉ theo data và q
  const fnRef = useRef({ getRowId, getSearchText });
  useEffect(() => { fnRef.current = { getRowId, getSearchText }; });
  const searchIndex = useMemo(() => new Map(data.map((r) => [fnRef.current.getRowId(r), normalizeVi(fnRef.current.getSearchText(r))])), [data]);
  const searched = useMemo(() => {
    const nq = normalizeVi(q);
    return nq ? data.filter((r) => searchIndex.get(fnRef.current.getRowId(r))!.includes(nq)) : data;
  }, [data, q, searchIndex]);

  // Khóa theo giá trị URL (chuỗi) để columnFilters/sorting không đổi tham chiếu mỗi lần render: nếu đổi, TanStack tính lại row model liên tục
  const facetSig = facets.map((f) => `${f.columnId}=${((url[`f.${f.columnId}`] as unknown as string[]) ?? []).join(",")}`).join("&");
  const columnFilters = useMemo<ColumnFiltersState>(
    () => facetSig.split("&").filter(Boolean).map((p) => { const i = p.indexOf("="); return { id: p.slice(0, i), value: p.slice(i + 1) ? p.slice(i + 1).split(",") : [] }; }).filter((f) => (f.value as string[]).length > 0),
    [facetSig],
  );
  const filterKey = `${q}|${facetSig}`;
  useEffect(() => {
    setSelection({});
  }, [filterKey]);
  const sortParam = String(url.sort ?? "");
  const sorting = useMemo<SortingState>(() => (sortParam ? [{ id: sortParam.split(".")[0]!, desc: sortParam.endsWith(".desc") }] : []), [sortParam]);
  const pageIndex = Math.max(0, Number(url.trang ?? 1) - 1);

  const columns = useMemo<ColumnDef<T, unknown>[]>(() => {
    const withFilter = props.columns.map((c) => {
      const id = (c as { accessorKey?: string }).accessorKey ?? c.id;
      return facets.some((f) => f.columnId === id)
        ? { ...c, filterFn: (row: { getValue: (id: string) => unknown }, colId: string, value: string[]) => value.length === 0 || value.includes(String(row.getValue(colId))) }
        : c;
    }) as ColumnDef<T, unknown>[];
    if (!bulkActions) return withFilter;
    // Ô chọn bị khóa đến khi client đã hydrate (prefsLoaded chỉ bật trong effect sau mount): HTML server có checkbox nhưng chưa có handler,
    // click sớm bị nuốt hoặc chọn được nhưng router chưa sẵn sàng nên nút hàng loạt không điều hướng.
    return [{
      id: "_chon", enableHiding: false, enableSorting: false,
      header: ({ table }) => <Checkbox aria-label="Chọn tất cả dòng trên trang" disabled={!prefsLoaded} checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")} onCheckedChange={(v) => table.toggleAllPageRowsSelected(Boolean(v))} />,
      cell: ({ row }) => <Checkbox aria-label="Chọn dòng" disabled={!prefsLoaded} checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(Boolean(v))} onClick={(e) => e.stopPropagation()} />,
    }, ...withFilter];
  }, [props.columns, facets, bulkActions, prefsLoaded]);

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table trả về hàm không memo hóa được; React Compiler tự bỏ qua component này, không ảnh hưởng đúng đắn
  const table = useReactTable({
    data: searched, columns, getRowId,
    // Trang nằm trong URL và đã được đặt lại thủ công khi đổi bộ lọc/sắp xếp. Để TanStack tự đặt lại thì nó gọi setUrl({trang:null}) sau MỖI lần
    // tính lại row model; setUrl ghi URL → render lại → tính lại → vòng lặp replaceState vài lần/giây, nuốt điều hướng router.push đang chờ.
    autoResetPageIndex: false,
    state: { columnFilters, sorting, columnVisibility: prefs.hidden, rowSelection: selection, pagination: { pageIndex, pageSize } },
    onColumnVisibilityChange: (u) => setPrefs((p) => ({ ...p, hidden: typeof u === "function" ? u(p.hidden) : u })),
    onRowSelectionChange: setSelection,
    onSortingChange: (u) => {
      const next = typeof u === "function" ? u(sorting) : u;
      void setUrl({ sort: next[0] ? `${next[0].id}.${next[0].desc ? "desc" : "asc"}` : null, trang: null });
    },
    onPaginationChange: (u) => {
      const next = typeof u === "function" ? u({ pageIndex, pageSize }) : u;
      void setUrl({ trang: next.pageIndex + 1 === 1 ? null : next.pageIndex + 1 });
    },
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(), getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(), getFacetedRowModel: getFacetedRowModel(), getFacetedUniqueValues: getFacetedUniqueValues(),
  });

  const filteredCount = table.getFilteredRowModel().rows.length;
  // autoResetPageIndex đã tắt (xem trên) nên tự kéo trang về khi dữ liệu co lại / liên kết sâu ?trang=99. URL 1-based; chỉ chạy khi trang vượt quá, nên không lặp.
  const pageCount = Math.max(1, Math.ceil(filteredCount / pageSize));
  useEffect(() => {
    if (pageIndex > 0 && pageIndex >= pageCount) void setUrl({ trang: pageCount > 1 ? pageCount : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageIndex, pageCount]);
  const selectedRows = table.getFilteredSelectedRowModel().rows.map((r) => r.original);
  const anyFilter = q !== "" || columnFilters.length > 0;
  const clearFilters = () => void setUrl({ q: null, trang: null, ...Object.fromEntries(facets.map((f) => [`f.${f.columnId}`, null])) });
  const currentQuery = [
    q && `q=${encodeURIComponent(q)}`,
    ...columnFilters.map((f) => `f.${f.id}=${(f.value as string[]).join(",")}`),
    sortParam && `sort=${sortParam}`,
  ].filter(Boolean).join("&");
  const applyQuery = (query: string) => {
    const sp = new URLSearchParams(query);
    void setUrl({
      q: sp.get("q"), sort: sp.get("sort"), trang: null,
      ...Object.fromEntries(facets.map((f) => [`f.${f.columnId}`, sp.get(`f.${f.columnId}`)?.split(",") ?? null])),
    });
  };
  const previewRow = url.xem ? data.find((r) => getRowId(r) === url.xem) : undefined;
  const rowH = prefs.density === "compact" ? "h-10" : "h-12";
  // Chip bộ lọc đang bật (nằm ngoài nhóm "Bộ lọc"): mỗi giá trị một nút bỏ lọc
  const activeChips = facets.flatMap((f) => (((url[`f.${f.columnId}`] as unknown as string[]) ?? []).map((v) => ({
    key: `${f.columnId}:${v}`, columnId: f.columnId, value: v, title: f.title, text: f.options.find((o) => o.value === v)?.label ?? v,
  }))));
  const removeChip = (columnId: string, value: string) => {
    const cur = ((url[`f.${columnId}`] as unknown as string[]) ?? []).filter((x) => x !== value);
    void setUrl({ [`f.${columnId}`]: cur.length ? cur : null, trang: null });
  };
  // Bấm hàng (trừ link/nút/ô chọn) đi tới link của ô dữ liệu đầu tiên; không có link thì không làm gì. Link vẫn còn cho bàn phím.
  const rowLinkHref = (tr: HTMLElement) => tr.querySelector<HTMLAnchorElement>("td a[href]")?.getAttribute("href") ?? null;
  const onRowClick = (e: React.MouseEvent<HTMLElement>, rowId: string) => {
    if (e.defaultPrevented || (e.target as HTMLElement).closest("a,button,input,label,select,textarea,[role=checkbox],[role=menuitem]")) return;
    if (renderPreview) { void setUrl({ xem: rowId }); return; }
    const href = rowLinkHref(e.currentTarget);
    if (href) router.push(href);
  };

  if (data.length === 0 && props.emptyState) return <>{props.emptyState}</>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Bộ lọc" className="flex flex-wrap items-center gap-2">
        <Input value={q} onChange={(e) => void setUrl({ q: e.target.value || null, trang: null })} placeholder={props.searchPlaceholder} aria-label={props.searchPlaceholder} className="h-8 w-[280px] max-sm:w-full" />
        {facets.map((f) => (
          <FacetedFilter key={f.columnId} title={f.title} options={f.options} counts={table.getColumn(f.columnId)?.getFacetedUniqueValues() ?? new Map()}
            selected={(url[`f.${f.columnId}`] as unknown as string[]) ?? []} onChange={(v) => void setUrl({ [`f.${f.columnId}`]: v.length ? v : null, trang: null })} />
        ))}
        {anyFilter && filteredCount > 0 && <Button variant="ghost" size="sm" className="h-8" onClick={clearFilters}><X aria-hidden className="size-4" />Xóa bộ lọc</Button>}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {props.toolbarExtra}
          <SavedViews storageKey={`dt:${tableId}:views`} currentQuery={currentQuery} onApply={applyQuery} />
          <ViewOptions table={table} density={prefs.density} onDensity={(density) => setPrefs((p) => ({ ...p, density }))} />
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeChips.map((c) => (
            <button key={c.key} type="button" aria-label={`Bỏ lọc ${c.title}: ${c.text}`} onClick={() => removeChip(c.columnId, c.value)}
              className="inline-flex h-7 items-center gap-1 rounded-full border bg-accent px-2.5 text-xs font-medium text-accent-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <span>{c.title}: {c.text}</span><X aria-hidden className="size-3.5" />
            </button>
          ))}
        </div>
      )}

      {bulkActions && selectedRows.length > 0 && (
        <div role="region" aria-label="Thao tác với các dòng đã chọn" className="flex items-center gap-3 rounded-lg border bg-accent px-3 py-2 text-sm text-accent-foreground">
          <span className="font-medium">Đã chọn {selectedRows.length}</span>
          {bulkActions(selectedRows, () => setSelection({}))}
          <Button variant="ghost" size="sm" className="ml-auto h-7" onClick={() => setSelection({})}>Bỏ chọn</Button>
        </div>
      )}

      {/* Dưới md không giới hạn chiều cao: không cuộn lồng trên cảm ứng. Từ md giới hạn 70vh để tiêu đề cột dính (Ruling 15-24) */}
      <Table regionLabel={label} containerClassName="surface-frame md:max-h-[70vh]">
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  const numeric = Boolean((h.column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric);
                  return (
                    <TableHead key={h.id} aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined} className={cn("whitespace-nowrap", numeric && "text-right")}>
                      {h.isPlaceholder ? null : h.column.getCanSort() && h.column.id !== "_chon" ? (
                        <button type="button" className={cn("inline-flex items-center gap-1 hover:text-foreground", numeric && "justify-end")} onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sorted === "asc" ? <ArrowUp aria-hidden className="size-3.5" /> : sorted === "desc" ? <ArrowDown aria-hidden className="size-3.5" /> : null}
                        </button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow><TableCell colSpan={columns.length} className="h-40 text-center">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <SearchX aria-hidden className="size-6" />
                  <p>Không có kết quả phù hợp với bộ lọc</p>
                  {anyFilter && <Button variant="outline" size="sm" onClick={clearFilters}>Xóa bộ lọc</Button>}
                </div>
              </TableCell></TableRow>
            ) : table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}
                className={cn(rowH, "cursor-pointer hover:bg-muted")}
                onClick={(e) => onRowClick(e, row.id)}
                // Chỉ Enter trên chính dòng mới mở xem nhanh; Enter trên checkbox/nút bên trong giữ hành vi riêng
                onKeyDown={renderPreview ? (e) => { if (e.key === "Enter" && e.target === e.currentTarget) void setUrl({ xem: row.id }); } : undefined}
                tabIndex={renderPreview ? 0 : undefined}>
                {row.getVisibleCells().map((cell) => { const meta = cell.column.columnDef.meta as { numeric?: boolean; wrap?: boolean } | undefined; return <TableCell key={cell.id} className={cn("py-1.5 text-[13px]", meta?.numeric && "tabular text-right", meta?.wrap && "min-w-[16rem] whitespace-normal")}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>; })}
              </TableRow>
            ))}
          </TableBody>
      </Table>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span className="tabular">{filteredCount} kết quả</span>
        <div className="flex items-center gap-2">
          <span className="tabular">Trang {table.getState().pagination.pageIndex + 1}/{Math.max(1, table.getPageCount())}</span>
          <Button variant="outline" size="icon" className="size-8" aria-label="Trang trước" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}><ChevronLeft aria-hidden className="size-4" /></Button>
          <Button variant="outline" size="icon" className="size-8" aria-label="Trang sau" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}><ChevronRight aria-hidden className="size-4" /></Button>
        </div>
      </div>

      {renderPreview && (
        <Sheet open={Boolean(previewRow)} onOpenChange={(o) => { if (!o) void setUrl({ xem: null }); }}>
          <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
            {previewRow && (<><SheetHeader><SheetTitle>{props.previewTitle?.(previewRow) ?? "Xem nhanh"}</SheetTitle></SheetHeader><div className="px-4 pb-6">{renderPreview(previewRow)}</div></>)}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
