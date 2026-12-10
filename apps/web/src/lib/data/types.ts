import type { AppUser, Scope } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

export interface Ctx { db: Db; user: AppUser; scope: Scope; now: Date }
