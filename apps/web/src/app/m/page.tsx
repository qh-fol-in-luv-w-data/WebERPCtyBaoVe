import { requireUser } from "@/lib/data/session";

export const dynamic = "force-dynamic";

export default async function GuardHome() {
  await requireUser("patrol.submit");
  return <h1>Hôm nay</h1>;
}
