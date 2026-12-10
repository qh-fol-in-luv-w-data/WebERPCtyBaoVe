"use client";
import { catchError, type ErrorInfo } from "next/error";
import { ErrorState } from "./error-state";

/** Ranh giới lỗi cho một phần (panel) của trang: lỗi ở phần này không làm hỏng các phần khác; nút Thử lại tải lại riêng phần đó */
function PanelError({ title }: { title?: string }, { retry }: ErrorInfo) {
  return <ErrorState title={title ? `Không tải được phần “${title}”` : "Không tải được phần này"} description="Đã có lỗi khi tải phần này. Các phần khác vẫn dùng được." onRetry={() => retry()} />;
}

export const PanelBoundary = catchError(PanelError);
