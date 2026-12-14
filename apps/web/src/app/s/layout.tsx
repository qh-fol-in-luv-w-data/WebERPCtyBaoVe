import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function SurveyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <main id="noi-dung" className="mx-auto max-w-2xl px-4 py-6">{children}</main>
    </div>
  );
}
