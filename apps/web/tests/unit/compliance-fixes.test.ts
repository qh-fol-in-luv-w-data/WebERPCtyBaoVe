import { beforeEach, describe, expect, it } from "vitest";
import { assigneeOptions } from "@/lib/data/action-items";
import { approvePay, checkIn, currentShiftFor, editTimes, recordManual, rejectRecords, returnToTime } from "@/lib/data/attendance";
import { ensureContractReminders, myReminders } from "@/lib/data/contract-reminders";
import { draftForEdit, generateDocument, updateDraftDocument } from "@/lib/data/contract-templates";
import { approveDocument, contractsOfCustomer, getDocument, setServiceContractStatus, uploadScan, uploadWord } from "@/lib/data/contracts";
import { ForbiddenError } from "@/lib/data/errors";
import { calculatePeriod, getPeriod, payrollCsv } from "@/lib/data/payroll";
import { activateFormula, createFormulaDraft, listPayRates } from "@/lib/data/payroll-config";
import { getPayslip } from "@/lib/data/payslips";
import { assignReplacement, listRosterWeeks, markAbsent, publishRoster, removeAssignment, saveAssignment, saveStaffing } from "@/lib/data/rosters";
import { decideSwap, respondSwap } from "@/lib/data/shift-requests";
import { pickDefaultAssignee } from "@/lib/domain/action-item";
import { docxToMarkdown } from "@/lib/domain/docx-markdown";
import { parseInline, parseMarkdown } from "@/lib/domain/markdown";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { p, r, STYLES, W, zip } from "./docx-fixture";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const today = toVnDate(new Date(DEMO_NOW));
const w0 = weekStartOf(today), w1 = addDays(w0, 7);

beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("Phân ca & đơn (bổ sung chuẩn hóa)", () => {
  it("saveAssignment chặn nhân viên chi nhánh khác; removeAssignment & publishRoster chặn tuần đã qua", () => {
    const db = getDb();
    expect(saveAssignment(ctxFor(U.admin), S.s1, {
      employeeId: "e-0027", shiftTemplateId: DOT3.shiftTemplates.n12, shiftDate: addDays(w1, 2), note: "",
    })).toMatchObject({ ok: false, fieldErrors: { employeeId: expect.stringContaining("chi nhánh khác") } });

    const pastWeek = addDays(w0, -7);
    const pastRoster = db.rosters.find((x) => x.siteId === S.s1 && x.weekStart === pastWeek)!;
    pastRoster.status = "draft";
    const pastShift = db.shiftAssignments.find((a) => a.rosterId === pastRoster.id)!;
    expect(removeAssignment(ctxFor(U.managerHn), pastShift.id)).toMatchObject({ ok: false, error: expect.stringContaining("đã qua") });
    expect(publishRoster(ctxFor(U.managerHn), pastRoster.id, { acceptWarnings: true })).toMatchObject({ ok: false, error: expect.stringContaining("đã qua") });
  });

  it("assignReplacement chặn ca đã kết thúc; saveStaffing chặn định biên trùng; listRosterWeeks tính gaps & cảnh báo lịch chưa lập", () => {
    const db = getDb();
    const ended = db.shiftAssignments.find((a) => a.siteId === S.s1 && a.shiftDate >= "2026-12-01" && new Date(a.plannedEnd) <= new Date(DEMO_NOW) && a.status === "planned")!;
    ended.status = "absent";
    ended.absentAt = ended.plannedStart;
    expect(assignReplacement(ctxFor(U.managerHn), ended.id, "e-0005")).toMatchObject({ ok: false, error: expect.stringContaining("kết thúc") });

    expect(saveStaffing(ctxFor(U.managerHn), S.s2, {
      shiftTemplateId: DOT3.shiftTemplates.n12, daysOfWeek: [1, 2], headcount: "1", effectiveFrom: today, effectiveTo: "",
    })).toMatchObject({ ok: false, error: expect.stringContaining("trùng") });

    const rS2 = db.rosters.find((x) => x.siteId === S.s2 && x.weekStart === w1)!;
    db.rosters = db.rosters.filter((x) => x.id !== rS2.id);
    db.shiftAssignments = db.shiftAssignments.filter((x) => x.rosterId !== rS2.id);
    const row = listRosterWeeks(ctxFor(U.admin), w1).find((x) => x.siteId === S.s2)!;
    expect(row.status).toBe("none");
    expect(row.warnings).toBeGreaterThan(0);
    expect(row.gaps).toBeGreaterThan(0);
  });

  it("markAbsent hủy đơn nhường ca đang mở; respondSwap chặn ca đã bắt đầu; decideSwap chặn người nhận đã nghỉ việc", () => {
    const db = getDb();
    const s = db.swapRequests.find((x) => x.id === "sw-02")!;
    const a = db.shiftAssignments.find((x) => x.id === s.fromAssignmentId)!;
    expect(markAbsent(ctxFor(U.managerHn), a.id, "Báo nghỉ đột xuất").ok).toBe(true);
    expect(s.status).toBe("cancelled");

    resetDb({ now: DEMO_NOW });
    const db2 = getDb();
    const pend = db2.swapRequests.find((x) => x.status === "pending")!;
    const pendShift = db2.shiftAssignments.find((x) => x.id === pend.fromAssignmentId)!;
    const recUser = db2.users.find((u) => u.employeeId === pend.toEmployeeId) ?? ctxFor(U.guardS1).user;
    const afterStart = { db: db2, user: { ...recUser, employeeId: pend.toEmployeeId }, scope: recUser.scope, now: new Date(pendShift.plannedStart) };
    expect(respondSwap(afterStart, pend.id, true)).toMatchObject({ ok: false, error: expect.stringContaining("bắt đầu") });

    const acc = db2.swapRequests.find((x) => x.id === "sw-02")!;
    db2.employees.find((e) => e.id === acc.toEmployeeId)!.status = "terminated";
    expect(decideSwap(ctxFor(U.commanderS1), "sw-02", { decision: "approve", note: "" })).toMatchObject({ ok: false, error: expect.stringContaining("không còn làm việc") });
  });
});

describe("Chấm công & App bảo vệ (bổ sung chuẩn hóa)", () => {
  it("recordManual & editTimes chặn giờ không khớp ngày ca đã chọn; rejectRecords xử lý bản open & chặn approve_time ở bước 2", () => {
    const db = getDb();
    const s = db.shiftAssignments.find((a) => a.siteId === S.s1 && a.status === "planned" && a.shiftDate >= "2026-12-01" && a.shiftDate <= addDays(today, -1)
      && db.rosters.some((x) => x.id === a.rosterId && x.status === "published"))!;
    for (const r of db.attendance) if (r.shiftAssignmentId === s.id) r.status = "rejected";
    const mismatch = recordManual(ctxFor(U.commanderS1), {
      employeeId: s.employeeId, siteId: S.s1, shiftAssignmentId: s.id, checkInDate: today, checkInTime: "06:00", checkOutDate: today, checkOutTime: "18:00", reason: "Ghi nhầm ngày",
    });
    expect(mismatch).toMatchObject({ ok: false, fieldErrors: { checkInDate: expect.stringContaining("không khớp") } });

    const linked = db.attendance.find((x) => x.siteId === S.s1 && x.status === "pending" && x.shiftAssignmentId !== null)!;
    expect(editTimes(ctxFor(U.commanderS1), linked.id, {
      checkInDate: today, checkInTime: "06:00", checkOutDate: today, checkOutTime: "12:00", reason: "Đổi nhầm ngày",
    })).toMatchObject({ ok: false, fieldErrors: { checkInDate: expect.stringContaining("không khớp") } });

    const openRec = db.attendance.find((x) => x.siteId === S.s1 && x.status === "open")!;
    const taRec = db.attendance.find((x) => x.siteId === S.s1 && x.status === "time_approved")!;
    expect(rejectRecords(ctxFor(U.commanderS1), [taRec.id], { reason: "Không thuộc bước 1" })).toMatchObject({ ok: false, error: expect.stringContaining("kế toán") });
    expect(rejectRecords(ctxFor(U.commanderS1), [openRec.id], { reason: "Vào nhầm ca" })).toEqual({ ok: true, data: { count: 1 } });

    const acc = ctxFor(U.accountant);
    const selfAcc = { ...acc, user: { ...acc.user, employeeId: taRec.employeeId } };
    expect(returnToTime(selfAcc, [taRec.id], { reason: "Tự trả lại" })).toMatchObject({ ok: false, error: expect.stringContaining("Không tự trả lại") });
  });

  it("currentShiftFor không gắn nhãn ca ngày mai cho hôm nay; checkIn chặn trùng bản ghi có sẵn", () => {
    const db = getDb();
    db.attendance = db.attendance.filter((x) => !(x.employeeId === "e-0002" && x.status === "open"));
    const noneToday = currentShiftFor({ db, user: ctxFor(U.guardS1).user, scope: ctxFor(U.guardS1).scope, now: new Date("2026-12-12T10:00:00+07:00") });
    expect(noneToday).toMatchObject({ shiftLabel: null, siteName: null, reason: "Hôm nay bạn không có ca." });

    db.attendance.push({
      id: "att-dup", employeeId: "e-0002", siteId: S.s1, shiftAssignmentId: null, workDate: "2026-12-13",
      checkInAt: "2026-12-13T05:00:00+07:00", checkOutAt: "2026-12-13T08:00:00+07:00", method: "commander", methodNote: "Ngoài lịch",
      recordedBy: U.commanderS1, minutes: { regular: 180, night: 0, overtime: 0, holiday: 0 }, lateMinutes: 0, earlyLeaveMinutes: 0,
      status: "pending", timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null, rejectReason: "", returnNote: "",
    });
    const res = checkIn({ db, user: ctxFor(U.guardS1).user, scope: ctxFor(U.guardS1).scope, now: new Date("2026-12-13T05:45:00+07:00") });
    expect(res).toMatchObject({ ok: false, error: expect.stringContaining("trùng") });
  });
});

describe("Lương & Hợp đồng & Hệ thống (bổ sung chuẩn hóa)", () => {
  it("payrollInputHash phát hiện đổi chức danh; calculatePeriod bắt FormulaError; payrollCsv đòi payroll.manage; listPayRates mới nhất trước", () => {
    const db = getDb();
    const acc = ctxFor(U.accountant);
    approvePay(acc, db.attendance.filter((r) => r.status === "time_approved" && r.workDate >= "2026-12-01").map((r) => r.id));
    calculatePeriod(acc, "2026-12");
    expect(getPeriod(acc, "2026-12").checks.stale).toBe(false);
    db.employees.find((e) => e.id === "e-0005")!.jobTitle = "Chỉ huy mục tiêu";
    expect(getPeriod(acc, "2026-12").checks.stale).toBe(true);

    const f = createFormulaDraft(acc, { name: "Chia cho không", expression: "don_gia / 0" });
    expect(f.ok).toBe(true);
    if (f.ok) activateFormula(acc, f.data.id);
    expect(calculatePeriod(acc, "2026-12")).toMatchObject({ ok: false, error: expect.stringContaining("chia cho 0") });

    const ro = { ...acc, user: { ...acc.user, role: "hr" as const } };
    expect(() => payrollCsv(ro, "2026-11")).toThrow(ForbiddenError);

    const rates = listPayRates(acc);
    for (let i = 1; i < rates.length; i++) {
      expect(rates[i - 1]!.effectiveFrom >= rates[i]!.effectiveFrom).toBe(true);
    }
    expect(getPayslip(acc, "ps-2026-11-NV0002").company).toEqual({ name: db.settings.company.name, hotline: db.settings.company.hotline });
  });

  it("H5 điền tiếp bản nháp & đưa HĐ vào hiệu lực; chặn upload HĐ chấm dứt; reminder lọc lại quyền; markdown & docx list >= 3", () => {
    const mgr = ctxFor(U.managerHn);
    const admin = ctxFor(U.admin);
    const first = generateDocument(mgr, { templateId: DOT3.templates.service, contractType: "service", contractId: DOT3.serviceContracts.draft, values: { ngay_ky: "20/12/2026" } });
    expect(first.ok && first.data.missing).toEqual(["gia_tri_hop_dong"]);
    if (!first.ok) return;

    const edit = draftForEdit(mgr, first.data.id);
    expect(edit.fields.find((f) => f.key === "ngay_ky")!.value).toBe("20/12/2026");
    const updated = updateDraftDocument(mgr, first.data.id, { ngay_ky: "20/12/2026", gia_tri_hop_dong: "500.000.000 ₫" });
    expect(updated.ok && updated.data.missing).toEqual([]);
    expect(getDocument(mgr, first.data.id).can.print).toBe(false);

    // Tạo lại khi bản đầu còn nháp vẫn là main và duyệt xong thì kích hoạt được
    const second = generateDocument(mgr, { templateId: DOT3.templates.service, contractType: "service", contractId: DOT3.serviceContracts.draft, values: { ngay_ky: "20/12/2026", gia_tri_hop_dong: "500.000.000 ₫" } });
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(getDocument(admin, second.data.id).doc.kind).toBe("main");
      expect(approveDocument(admin, second.data.id).ok).toBe(true);
      expect(setServiceContractStatus(admin, DOT3.serviceContracts.draft, "active").ok).toBe(true);
    }

    expect(setServiceContractStatus(admin, DOT3.serviceContracts.c1, "terminated").ok).toBe(true);
    const tinyZip = zip({ "word/document.xml": `<w:document ${W}><w:body>${p(r("Test"))}</w:body></w:document>`, "word/styles.xml": STYLES });
    expect(uploadWord(admin, { type: "service", id: DOT3.serviceContracts.c1 }, { name: "a.docx", bytes: tinyZip }, { title: "Phụ lục", kind: "annex" })).toMatchObject({ ok: false, error: expect.stringContaining("chấm dứt") });
    expect(uploadScan(admin, { type: "service", id: DOT3.serviceContracts.c1 }, { name: "a.pdf", bytes: Buffer.from("pdf") }, { title: "Scan", kind: "annex" })).toMatchObject({ ok: false, error: expect.stringContaining("chấm dứt") });

    // Scope filter trên topbar không ẩn HĐ của khách hàng đã mở
    const hcmScoped = { ...admin, scope: { type: "branch" as const, branchId: IDS.branches.hcm } };
    expect(contractsOfCustomer(hcmScoped, "c-01")!.length).toBeGreaterThan(0);

    // myReminders kiểm lại quyền contract.labor.read
    const db = getDb();
    ensureContractReminders(admin);
    const hrUser = db.users.find((u) => u.id === U.hr)!;
    expect(myReminders(ctxFor(U.hr)).some((x) => x.contractType === "labor")).toBe(true);
    hrUser.role = "accountant";
    expect(myReminders(ctxFor(U.hr)).some((x) => x.contractType === "labor")).toBe(false);

    // docx danh sách 4 mục giữ thành 1 khối <ul>, _italic_ không hỏng tên khóa
    const listDoc = zip({
      "word/document.xml": `<w:document ${W}><w:body>${p(r("A"), '<w:numPr><w:ilvl w:val="0"/></w:numPr>')}${p(r("B"), '<w:numPr><w:ilvl w:val="0"/></w:numPr>')}${p(r("C"), '<w:numPr><w:ilvl w:val="0"/></w:numPr>')}${p(r("D"), '<w:numPr><w:ilvl w:val="0"/></w:numPr>')}</w:body></w:document>`,
    });
    const md = docxToMarkdown(listDoc).markdown;
    expect(parseMarkdown(md)).toEqual([{ t: "ul", items: [0, 1, 2, 3].map((i) => ({ level: 0, content: [{ text: "ABCD"[i]!, b: false, i: false }] })) }]);
    expect(parseInline("_Văn bản demo._ và {{so_hop_dong}}")).toEqual([
      { text: "Văn bản demo.", b: false, i: true },
      { text: " và {{so_hop_dong}}", b: false, i: false },
    ]);
  });

  it("tài khoản đã khóa không xuất hiện trong danh sách giao việc hoặc mặc định", () => {
    const db = getDb();
    db.users.find((u) => u.id === U.commanderS1)!.status = "locked";
    expect(assigneeOptions(db, S.s1).map((o) => o.value)).not.toContain(U.commanderS1);
    expect(pickDefaultAssignee({ users: db.users, siteId: S.s1, siteBranchId: IDS.branches.hn })).toBe(U.managerHn);
  });
});
