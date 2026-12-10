import "server-only";
import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "./errors";

export function guardPage<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof ForbiddenError) redirect("/khong-co-quyen");
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}
