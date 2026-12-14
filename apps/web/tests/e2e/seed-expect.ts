import { DEMO_NOW } from "@/lib/mock/fixtures";
import { createSeedData } from "@/lib/mock/seed";

export const seedNow = () => createSeedData({ now: new Date(DEMO_NOW) });

/** Ca đã công bố còn nhường được (≥ 12 giờ nữa mới vào, chưa có đơn nhường) của một tài khoản app */
export function swappableShift(userId: string): string {
  const db = seedNow();
  const me = db.users.find((u) => u.id === userId)!.employeeId;
  const published = new Set(db.rosters.filter((r) => r.status === "published").map((r) => r.id));
  return db.shiftAssignments.find((a) => a.employeeId === me && a.status === "planned" && published.has(a.rosterId)
    && Date.parse(a.plannedStart) - Date.parse(DEMO_NOW) >= 12 * 3_600_000 && !db.swapRequests.some((s) => s.fromAssignmentId === a.id))!.id;
}
