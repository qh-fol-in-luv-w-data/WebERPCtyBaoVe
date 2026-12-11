import { COMPANY } from "@/lib/domain/company";

export default function LinkInvalid() {
  return (
    <header className="space-y-1">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{COMPANY.name}</p>
      <h1 className="text-title">Link không còn hiệu lực</h1>
      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {COMPANY.name} qua số {COMPANY.hotline} để nhận link mới.</p>
    </header>
  );
}
