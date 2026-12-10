"use client";
import { useEffect, useState } from "react";

function label(ms: number): string {
  const min = Math.max(0, Math.ceil(ms / 60_000));
  return min < 60 ? `${min} phút` : `${Math.floor(min / 60)} giờ ${min % 60} phút`;
}

/** Đếm ngược theo giờ thiết bị; lần render đầu dùng giờ server để khớp hydrate */
export function Countdown({ to, serverNow, prefix }: { to: string; serverNow: number; prefix: string }) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  return <span>{prefix} {label(Date.parse(to) - now)}</span>;
}
