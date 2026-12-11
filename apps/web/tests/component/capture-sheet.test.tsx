// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GuardSlot } from "@/lib/data/guard";

// Review cuối S7 (M11 / 1c T3): không đóng khi đang gửi; còn ảnh chưa gửi thì hỏi trước khi đóng; tối đa 2 ảnh
let shot = 0;
vi.mock("@/components/mobile/use-camera", () => ({
  useCamera: () => ({ videoRef: { current: {} }, state: "ready", torch: { supported: false, on: false }, toggleTorch: vi.fn(), retry: vi.fn() }),
}));
vi.mock("@/components/mobile/queue-owner", () => ({ useQueueOwner: () => "u1" }));
vi.mock("@/lib/client/photo", () => ({ capturePhoto: () => ({ dataUrl: "data:image/jpeg;base64,AAAA", aHash: "0123456789abcdef", takenAt: Date.now() + ++shot }) }));
const send = vi.fn();
vi.mock("@/lib/client/submission-sender", () => ({ sendSubmission: (...a: unknown[]) => send(...a) }));

const { CaptureSheet } = await import("@/app/m/(app)/tuan-tra/capture-sheet");
const slot: GuardSlot = {
  slotId: "s1", pointId: "p1", pointCode: "S01-P1", pointName: "Cổng chính", instruction: "Kiểm tra cổng.",
  opensAt: "2026-12-10T20:00:00+07:00", dueAt: "2026-12-10T22:00:00+07:00", graceUntil: "2026-12-10T22:10:00+07:00", minPhotos: 1,
  state: "open", status: "upcoming", checklist: [{ id: "ci-1", content: "Cửa đã khóa", required: true }],
};

describe("CaptureSheet", () => {
  beforeEach(() => { send.mockReset(); shot = 0; });

  it("chưa chụp ảnh: Esc đóng ngay", async () => {
    const onClose = vi.fn();
    render(<CaptureSheet slot={slot} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it("còn ảnh chưa gửi: Esc hỏi xác nhận; Ở lại giữ ảnh, Bỏ lượt chụp mới đóng", async () => {
    const onClose = vi.fn();
    render(<CaptureSheet slot={slot} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Chụp ảnh" }));
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    const ask = await screen.findByRole("alertdialog", { name: "Bỏ lượt chụp chưa gửi?" });
    await userEvent.click(within(ask).getByRole("button", { name: "Ở lại" }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("img", { name: "Ảnh đã chụp 1" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Bỏ lượt chụp" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it("đang gửi: Esc không đóng hộp thoại", async () => {
    const onClose = vi.fn();
    let resolve!: (v: unknown) => void;
    send.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(<CaptureSheet slot={slot} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Chụp ảnh" }));
    await userEvent.click(screen.getByRole("button", { name: "An toàn" }));
    await userEvent.click(screen.getByRole("button", { name: "Gửi" }));
    expect(screen.getByRole("button", { name: "Đang gửi…" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await act(async () => resolve({ kind: "sent", status: "on_time" }));
    expect(await screen.findByText("Đã ghi nhận")).toBeInTheDocument();
  });
  it("bấm chụp nhanh nhiều lần trong một lượt cập nhật: không vượt 2 ảnh", () => {
    render(<CaptureSheet slot={slot} onClose={vi.fn()} />);
    const btn = screen.getByRole("button", { name: "Chụp ảnh" });
    act(() => { for (let i = 0; i < 4; i++) btn.click(); });
    expect(screen.getAllByRole("img", { name: /Ảnh đã chụp/ })).toHaveLength(2);
    fireEvent.click(btn);
    expect(screen.getAllByRole("img", { name: /Ảnh đã chụp/ })).toHaveLength(2);
  });
});
