import { DEMO_NOW } from "@/lib/mock/fixtures";
import { createSeedData } from "@/lib/mock/seed";

export const seedNow = () => createSeedData({ now: new Date(DEMO_NOW) });
