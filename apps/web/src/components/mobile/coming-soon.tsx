import { Construction } from "lucide-react";

export function ComingSoon({ title, batch, description }: { title: string; batch: 2 | 3; description: string }) {
  return (
    <div className="space-y-3 rounded-xl border bg-card p-6 text-center">
      <Construction aria-hidden className="mx-auto size-8 text-muted-foreground" />
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="font-medium">{title} thuộc đợt {batch}</p>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
