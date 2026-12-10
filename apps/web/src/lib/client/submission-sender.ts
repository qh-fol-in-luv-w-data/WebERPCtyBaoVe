import type { SubmissionPayload } from "@/lib/domain/submission-schema";
import type { SlotStatus } from "@/lib/domain/types";

export type SendOutcome =
  | { kind: "sent"; status: SlotStatus }
  | { kind: "queued" }
  | { kind: "rejected"; code: string; error: string; fieldErrors?: Record<string, string> };

export async function postSubmission(payload: SubmissionPayload): Promise<SendOutcome | { kind: "network" }> {
  let res: Response;
  try {
    res = await fetch("/api/m/submissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  } catch {
    return { kind: "network" };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: SlotStatus; code?: string; error?: string; fieldErrors?: Record<string, string> };
  if (res.ok && body.status) return { kind: "sent", status: body.status };
  return { kind: "rejected", code: body.code ?? `HTTP_${res.status}`, error: body.error ?? "Gửi không thành công.", fieldErrors: body.fieldErrors };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- meta dùng ở Task 4 (hàng đợi ngoại tuyến)
export async function sendSubmission(payload: SubmissionPayload, _meta: { pointLabel: string }): Promise<SendOutcome> {
  const r = await postSubmission(payload);
  return r.kind === "network" ? { kind: "rejected", code: "NETWORK", error: "Không gửi được. Kiểm tra mạng rồi thử lại." } : r;
}
