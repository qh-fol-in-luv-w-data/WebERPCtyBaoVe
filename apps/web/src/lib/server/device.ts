export function isMobileUserAgent(ua: string | null | undefined, chMobile?: string | null): boolean {
  if (chMobile === "?1") return true;
  if (!ua) return false;
  if (/\b(iPad|Tablet|PlayBook|Silk)\b/i.test(ua)) return false;
  if (/Android/i.test(ua)) return /Mobile/i.test(ua);
  return /\b(iPhone|iPod|Windows Phone|BlackBerry|Opera Mini|IEMobile|Mobile)\b/i.test(ua);
}

export function isMobileRequest(hdrs: Pick<Headers, "get">): boolean {
  return isMobileUserAgent(hdrs.get("user-agent"), hdrs.get("sec-ch-ua-mobile"));
}
