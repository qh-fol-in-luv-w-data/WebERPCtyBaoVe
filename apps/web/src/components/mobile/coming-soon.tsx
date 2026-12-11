import { Construction } from "lucide-react";

export function ComingSoon({ title, batch, description }: { title: string; batch: 2 | 3; description: string }) {
  return (
    <>
      <h1 className="text-xl font-bold">{title}</h1>
      <div className="surface-frame space-y-2 p-4">
        <p className="flex items-center gap-2 font-medium"><Construction aria-hidden className="size-5 shrink-0 text-muted-foreground" />{title} thuộc đợt {batch}</p>
        <p className="text-muted-foreground">{description}</p>
      </div>
    </>
  );
}
