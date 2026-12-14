export const DEMO_NOW = "2026-12-10T21:30:00+07:00";
export const DEMO_SEED = 20261210;
export const IDS = {
  branches: { hn: "b-hn", hcm: "b-hcm" },
  sites: { s1: "s-01", s2: "s-02", s3: "s-03", s4: "s-04", s5: "s-05" },
  projects: { p1: "p-01", p2: "p-02", p3: "p-03" },
  users: { admin: "u-admin", managerHn: "u-ql-hn", hr: "u-nhansu", accountant: "u-ketoan", commanderS1: "u-chihuy-s1", guardS1: "u-baove-s1", guardS4: "u-baove-s4" },
} as const;
export const DEMO_TOKENS = { s1Yesterday: "demo-s1-hom-qua-7f3a9c2e5b1d4a6f", s3Revoked: "demo-s3-thu-hoi-2c8e4f1a9b7d3e5c", s2Expired: "demo-s2-het-han-9d1b3f7a5c2e8a4b",
  surveyOpen: "demo-ks-dang-mo-4b7e1c9a2f6d8e3b", surveyAnswered: "demo-ks-da-tra-loi-8c2a5e7f1b3d9a6c" } as const;
/** Mã cố định của dữ liệu Đợt 2 (seed-dot2.ts) */
export const DOT2 = {
  courses: { vh01: "tc-vh01", kl01: "tc-kl01", nv01: "tc-nv01", pc01: "tc-pc01", ch01: "tc-ch01" },
  paths: { newHire: "lt-01", periodic: "lt-02" },
  weeklyTemplate: "wt-01",
  surveyTemplate: "st-01",
  schedules: { monthly: "ss-01", projectEnd: "ss-02" },
  enrollmentPc01: "en-pc01-gs1",
} as const;
/** Mã cố định của dữ liệu Đợt 3 (seed-dot3.ts) */
export const DOT3 = {
  shiftTemplates: { s: "st-s", c: "st-c", d: "st-d", n12: "st-n12", d12: "st-d12" },
  formula: "pf-luong-gio-1",
  components: { luongGio: "pc-luong-gio", xang: "pc-xang", trachNhiem: "pc-trach-nhiem", dongPhuc: "pc-dong-phuc" },
  templates: { service: "tpl-hddv-1", labor: "tpl-hdld-1", serviceDraft: "tpl-hddv-2" },
  serviceContracts: { c1: "sc-01", c2: "sc-02", c3: "sc-03", draft: "sc-04" },
} as const;
