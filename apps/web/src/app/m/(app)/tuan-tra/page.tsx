import { getCtx } from "@/lib/data/context";
import { guardSlots } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { PatrolList } from "./patrol-list";

export const metadata = { title: "Tuần tra" };

export default async function PatrolPage({ searchParams }: { searchParams: Promise<{ chup?: string }> }) {
  const { chup } = await searchParams;
  const ctx = await getCtx("patrol.submit");
  const slots = guardPage(() => guardSlots(ctx));
  return (
    <>
      <h1 className="text-xl font-semibold">Tuần tra</h1>
      <PatrolList slots={slots} now={ctx.now.getTime()} initialCapture={chup} />
    </>
  );
}
