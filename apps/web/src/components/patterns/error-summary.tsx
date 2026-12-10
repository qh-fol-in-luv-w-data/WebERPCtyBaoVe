"use client";
import { useEffect, useRef } from "react";

export function ErrorSummary({ errors, labels }: { errors: Record<string, string>; labels: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const keys = Object.keys(errors);
  useEffect(() => { if (keys.length) ref.current?.focus(); }, [keys.length]);
  if (!keys.length) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-labelledby="tom-tat-loi" className="rounded-xl border-2 border-destructive bg-card p-4 focus:outline-none">
      <h2 id="tom-tat-loi" className="font-semibold text-destructive">Có {keys.length} trường cần sửa</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {keys.map((k) => <li key={k}><a className="underline" href={`#${k}`}>{labels[k] ?? k}: {errors[k]}</a></li>)}
      </ul>
    </div>
  );
}
