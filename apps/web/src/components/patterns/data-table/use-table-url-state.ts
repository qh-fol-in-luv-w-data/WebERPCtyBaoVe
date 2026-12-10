"use client";
import { parseAsArrayOf, parseAsInteger, parseAsString, useQueryStates } from "nuqs";

export function useTableUrlState(facetIds: string[]) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parsers: Record<string, any> = {
    q: parseAsString.withDefault(""),
    sort: parseAsString.withDefault(""),
    trang: parseAsInteger.withDefault(1),
    xem: parseAsString.withDefault(""),
    ...Object.fromEntries(facetIds.map((id) => [`f.${id}`, parseAsArrayOf(parseAsString, ",").withDefault([])])),
  };
  return useQueryStates(parsers, { shallow: true, history: "replace" });
}
