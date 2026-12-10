export class ForbiddenError extends Error {
  constructor(message = "Bạn không có quyền thực hiện thao tác này.") { super(message); this.name = "ForbiddenError"; }
}
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export class NotFoundError extends Error {
  constructor(message = "Không tìm thấy dữ liệu.") { super(message); this.name = "NotFoundError"; }
}
