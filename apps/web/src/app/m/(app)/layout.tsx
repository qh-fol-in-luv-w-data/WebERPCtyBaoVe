import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleUser, ShieldCheck } from "lucide-react";
import { QueueOwnerProvider } from "@/components/mobile/queue-owner";
import { NetworkBanner } from "@/components/mobile/network-banner";
import { BottomTabs } from "@/components/mobile/bottom-tabs";
import { guardPage } from "@/lib/data/page-guard";
import { guardSiteId } from "@/lib/data/guard";
import { getCurrentUser } from "@/lib/data/session";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

export default async function MobileLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/m/dang-nhap");
  // Chặn một lần ở layout: cần patrol.submit, phạm vi mục tiêu và hồ sơ nhân viên
  const db = await ensureDbReady();
  guardPage(() => guardSiteId({ db, user, scope: user.scope, now: getNow() }));
  return (
    <QueueOwnerProvider ownerId={user.id}>
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-background md:max-w-2xl md:border-x lg:max-w-3xl">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card px-4">
        <span className="flex items-center gap-2 text-base font-semibold"><ShieldCheck aria-hidden className="size-6 text-primary" />Tuần tra</span>
        <Link href="/m/tai-khoan" aria-label="Tài khoản" className="grid size-12 place-items-center rounded-md hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <CircleUser aria-hidden className="size-6" />
        </Link>
      </header>
      <NetworkBanner />
      <main id="noi-dung" className="flex-1 space-y-4 px-4 pt-4 pb-24 text-base">{children}</main>
      <BottomTabs />
    </div>
    </QueueOwnerProvider>
  );
}
