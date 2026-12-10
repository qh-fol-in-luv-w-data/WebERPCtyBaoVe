import { LinkIcon } from "lucide-react";
import { COMPANY } from "@/lib/domain/company";

export default function LinkInvalid() {
  return (
    <div className="mx-auto max-w-md space-y-3 rounded-xl border bg-card p-8 text-center">
      <LinkIcon aria-hidden className="mx-auto size-8 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Link không còn hiệu lực</h1>
      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {COMPANY.name} qua số {COMPANY.hotline} để nhận link mới.</p>
    </div>
  );
}
