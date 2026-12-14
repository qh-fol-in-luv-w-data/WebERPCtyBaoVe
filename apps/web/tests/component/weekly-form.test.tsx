// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { WeeklyForm } from "@/app/m/(app)/bao-cao-tuan/[weekStart]/weekly-form";
import type { WeeklyFormData } from "@/lib/data/weekly-reports";

const submit = vi.fn<(week: string, values: unknown) => Promise<unknown>>(async () => ({ ok: true, data: { id: "wr-1" } }));
const draft = vi.fn<(week: string, values: unknown) => Promise<unknown>>(async () => ({ ok: true, data: undefined }));
vi.mock("@/app/m/(app)/bao-cao-tuan/actions", () => ({ submitWeeklyReportAction: (w: string, v: unknown) => submit(w, v), saveWeeklyDraftAction: (w: string, v: unknown) => draft(w, v) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

const form: WeeklyFormData = {
  weekStart: "2026-11-30", label: "30/11 – 06/12/2026", siteName: "S01", state: "overdue", editable: true, reportId: null, returnedNote: null, today: "2026-12-10",
  items: [{ id: "wi-1", seq: 1, itemType: "checkbox", content: "Quân số đủ", required: true }, { id: "wi-5", seq: 2, itemType: "number", content: "Số lần kiểm tra đêm", required: true }],
  values: { answers: { "wi-1": { value: "", note: "" }, "wi-5": { value: "", note: "" } }, backlog: [{ actionItemId: "ai-1", decision: "", note: "" }], newItems: [], recommendation: "" },
  backlog: [{ canClose: false, item: { id: "ai-1", code: "VX-0001", title: "Thay bóng đèn", description: "", sourceType: "manual", sourceLabel: "Giao trực tiếp", sourceHref: null, siteId: "s-01", siteName: "S01", assigneeUserId: "x", assigneeName: "Quản lý", dueDate: "2026-12-02", status: "open", overdue: true, createdAt: "", closedAt: null, resolution: null, returnNote: null, carriedWeeks: 1, canUpdate: false, canManage: false, next: [], assignees: [] } }],
  summary: { compliancePct: null, slotTotal: 0, missed: 0, unsafe: 0, incidents: 0, actionsOpened: 0, actionsClosed: 0 },
};

beforeEach(() => { submit.mockClear(); draft.mockClear(); });

it("nộp thiếu: báo lỗi từng mục, không gọi server; chọn Không đạt mới hiện ô ghi rõ", async () => {
  render(<WeeklyForm form={form} />);
  expect(screen.queryByLabelText(/Ghi rõ chỗ chưa đạt/)).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Nộp báo cáo" }));
  expect(await screen.findByText("Chọn một mức")).toBeVisible();
  expect(screen.getByText("Chọn Đã xử lý xong hoặc Chuyển tuần sau")).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
  await userEvent.click(within(screen.getByRole("radiogroup", { name: /Quân số đủ/ })).getByRole("radio", { name: "Không đạt" }));
  expect(screen.getByLabelText(/Ghi rõ chỗ chưa đạt/)).toBeVisible();
});
it("việc giao cho người khác chỉ chuyển tuần được; đủ thông tin thì nộp", async () => {
  render(<WeeklyForm form={form} />);
  const item = screen.getByTestId("ton-dong-VX-0001");
  expect(item).toHaveTextContent("Tồn 1 tuần");
  expect(within(item).getByRole("radio", { name: "Đã xử lý xong" })).toBeDisabled();
  await userEvent.click(within(screen.getByRole("radiogroup", { name: /Quân số đủ/ })).getByRole("radio", { name: "Đạt" }));
  await userEvent.type(screen.getByLabelText(/Số lần kiểm tra đêm/), "3");
  await userEvent.click(within(item).getByRole("radio", { name: "Chuyển tuần sau" }));
  await userEvent.type(within(item).getByLabelText(/Lý do chuyển tuần/), "Chờ cấp vật tư");
  await userEvent.click(screen.getByRole("button", { name: "Nộp báo cáo" }));
  expect(submit).toHaveBeenCalledWith("2026-11-30", expect.objectContaining({ answers: { "wi-1": { value: "ok", note: "" }, "wi-5": { value: "3", note: "" } }, backlog: [{ actionItemId: "ai-1", decision: "carry", note: "Chờ cấp vật tư" }] }));
});
it("việc khảo sát: báo xong thì chờ xác nhận; đang chờ thì chỉ chuyển tuần được (Q4)", async () => {
  const item = form.backlog[0]!.item;
  const { unmount } = render(<WeeklyForm form={{ ...form, backlog: [{ canClose: true, item: { ...item, sourceType: "survey", status: "in_progress" } }] }} />);
  await userEvent.click(screen.getByRole("radio", { name: "Đã xử lý xong" }));
  expect(screen.getByText("Việc từ khảo sát: quản lý xác nhận thì việc mới đóng.")).toBeVisible();
  unmount();
  render(<WeeklyForm form={{ ...form, backlog: [{ canClose: false, item: { ...item, sourceType: "survey", status: "pending_confirm" } }] }} />);
  expect(screen.getByTestId("ton-dong-VX-0001")).toHaveTextContent("Chờ xác nhận");
  expect(screen.getByRole("radio", { name: "Đã xử lý xong" })).toBeDisabled();
});
it("lưu nháp không bắt đủ thông tin", async () => {
  render(<WeeklyForm form={form} />);
  await userEvent.click(screen.getByRole("button", { name: "Lưu nháp" }));
  expect(draft).toHaveBeenCalledTimes(1);
});
