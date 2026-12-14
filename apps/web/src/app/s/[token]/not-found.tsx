import { getCompany } from "@/lib/data/settings";
import { getDb } from "@/lib/mock/store";

export default function LinkInvalid() {
  const company = getCompany(getDb());
  return (
    <header className="space-y-1">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{company.name}</p>
      <h1 className="text-title">Link không còn hiệu lực</h1>
      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {company.name} qua số {company.hotline} để nhận link mới.</p>
    </header>
  );
}
