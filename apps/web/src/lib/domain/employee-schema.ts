import { z } from "zod";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const required = (label: string) => z.string().trim().min(1, `Nhập ${label}`);
const requiredDate = (label: string) => z.string().regex(DATE_RE, `Chọn ${label}`);
const optionalText = z.string().trim().transform((v) => v || null);
const optionalDate = z.string().refine((v) => v === "" || DATE_RE.test(v), "Ngày không hợp lệ").transform((v) => v || null);
const optionalInt = (label: string, min: number, max: number) =>
  z.string().trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), `${label} từ ${min} đến ${max}`)
    .transform((v) => (v ? Number(v) : null));

export const identitySchema = z.object({
  fullName: required("họ và tên").max(100, "Họ và tên tối đa 100 ký tự"),
  gender: z.enum(["male", "female"], { error: "Chọn giới tính" }),
  dob: requiredDate("ngày sinh"),
  birthPlace: required("nơi sinh"),
  hometown: required("quê quán"),
  ethnicity: required("dân tộc"),
  nationality: required("quốc tịch"),
});

export const idDocsSchema = z.object({
  idNumber: z.string().trim().regex(/^\d{12}$/, "Số CCCD gồm 12 chữ số").refine((v) => v.startsWith("999"), "Bản demo chỉ nhận CCCD giả bắt đầu bằng 999"),
  idIssueDate: requiredDate("ngày cấp"),
  idIssuePlace: required("nơi cấp"),
  socialInsuranceNo: z.string().trim().refine((v) => v === "" || /^\d{10}$/.test(v), "Mã số BHXH gồm 10 chữ số").transform((v) => v || null),
});

export const contactSchema = z.object({
  phone: z.string().trim().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"),
  email: z.string().trim().refine((v) => v === "" || z.email().safeParse(v).success, "Email không hợp lệ").transform((v) => v || null),
  permanentAddress: required("địa chỉ thường trú"),
  currentAddress: required("nơi ở hiện tại"),
});

export const emergencySchema = z.object({
  emergencyName: required("họ tên người liên hệ khẩn cấp"),
  emergencyRelation: required("quan hệ"),
  emergencyPhone: z.string().trim().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"),
});

export const healthSchema = z.object({
  heightCm: optionalInt("Chiều cao (cm)", 120, 220),
  weightKg: optionalInt("Cân nặng (kg)", 35, 150),
  bloodType: z.enum(["", "O", "A", "B", "AB"]).transform((v) => v || null),
  healthCheckDate: optionalDate,
});

export const educationSchema = z.object({
  educationLevel: z.enum(["primary", "lower_secondary", "upper_secondary", "vocational", "college", "university"], { error: "Chọn trình độ học vấn" }),
  professionalLevel: optionalText,
});

const guardCertBase = z.object({ certDocNo: optionalText, certIssuer: optionalText, certIssueDate: optionalDate, certExpiryDate: optionalDate });
type GuardCertOut = z.output<typeof guardCertBase>;
function refineGuardCert(v: GuardCertOut, ctx: z.RefinementCtx) {
  const any = v.certDocNo || v.certIssuer || v.certIssueDate || v.certExpiryDate;
  if (!any) return;
  if (!v.certDocNo) ctx.addIssue({ code: "custom", path: ["certDocNo"], message: "Nhập số chứng chỉ" });
  if (!v.certIssuer) ctx.addIssue({ code: "custom", path: ["certIssuer"], message: "Nhập cơ quan cấp" });
  if (!v.certIssueDate) ctx.addIssue({ code: "custom", path: ["certIssueDate"], message: "Chọn ngày cấp" });
  if (!v.certExpiryDate) ctx.addIssue({ code: "custom", path: ["certExpiryDate"], message: "Chọn ngày hết hạn" });
  if (v.certIssueDate && v.certExpiryDate && v.certExpiryDate <= v.certIssueDate) ctx.addIssue({ code: "custom", path: ["certExpiryDate"], message: "Ngày hết hạn phải sau ngày cấp" });
}
export const guardCertSchema = guardCertBase.superRefine(refineGuardCert);

export const positionSchema = z.object({
  branchId: required("chi nhánh"),
  jobTitle: required("chức danh"),
  hireDate: requiredDate("ngày vào làm"),
});

export const familyMemberSchema = z.object({
  relation: required("quan hệ"),
  fullName: required("họ tên"),
  birthYear: optionalInt("Năm sinh", 1900, 2026),
  occupation: optionalText,
  address: optionalText,
});

export const createEmployeeSchema = z
  .object({
    ...identitySchema.shape, ...idDocsSchema.shape, ...contactSchema.shape, ...emergencySchema.shape,
    family: z.array(familyMemberSchema).max(10, "Tối đa 10 người"),
    ...educationSchema.shape, ...guardCertBase.shape, ...positionSchema.shape,
  })
  .superRefine((v, ctx) => refineGuardCert(v, ctx));

export const qualificationSchema = z
  .object({
    qualType: z.enum(["security_guard_cert", "degree", "certificate"], { error: "Chọn loại" }),
    name: required("tên bằng cấp/chứng chỉ"),
    docNo: optionalText,
    issuer: required("nơi cấp"),
    issueDate: requiredDate("ngày cấp"),
    expiryDate: optionalDate,
  })
  .superRefine((v, ctx) => {
    if (v.expiryDate && v.expiryDate <= v.issueDate) ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Ngày hết hạn phải sau ngày cấp" });
    if (v.qualType === "security_guard_cert") {
      if (!v.docNo) ctx.addIssue({ code: "custom", path: ["docNo"], message: "Nhập số chứng chỉ" });
      if (!v.expiryDate) ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Chọn ngày hết hạn" });
    }
  });

export const conductSchema = z.object({
  kind: z.enum(["reward", "discipline"]),
  eventDate: requiredDate("ngày"),
  title: required("hình thức"),
  description: required("nội dung"),
  decisionNo: optionalText,
  siteId: optionalText,
});

export const SECTION_SCHEMAS = {
  identity: identitySchema, idDocs: idDocsSchema, contact: contactSchema, emergency: emergencySchema,
  health: healthSchema, education: educationSchema, position: positionSchema,
} as const;
export type SectionKey = keyof typeof SECTION_SCHEMAS;

export const SECTION_LABEL: Record<SectionKey, string> = {
  identity: "Nhận dạng", idDocs: "Giấy tờ tùy thân", contact: "Liên hệ và địa chỉ", emergency: "Liên hệ khẩn cấp",
  health: "Sức khỏe", education: "Trình độ", position: "Vị trí hiện tại",
};

export const FIELD_LABEL: Record<string, string> = {
  fullName: "Họ và tên", gender: "Giới tính", dob: "Ngày sinh", birthPlace: "Nơi sinh", hometown: "Quê quán", ethnicity: "Dân tộc", nationality: "Quốc tịch",
  idNumber: "Số CCCD", idIssueDate: "Ngày cấp", idIssuePlace: "Nơi cấp", socialInsuranceNo: "Mã số BHXH",
  phone: "Số điện thoại", email: "Email", permanentAddress: "Địa chỉ thường trú", currentAddress: "Nơi ở hiện tại",
  emergencyName: "Người liên hệ khẩn cấp", emergencyRelation: "Quan hệ", emergencyPhone: "Số điện thoại khẩn cấp",
  heightCm: "Chiều cao (cm)", weightKg: "Cân nặng (kg)", bloodType: "Nhóm máu", healthCheckDate: "Ngày khám sức khỏe gần nhất",
  educationLevel: "Học vấn phổ thông", professionalLevel: "Trình độ chuyên môn",
  branchId: "Chi nhánh", jobTitle: "Chức danh", hireDate: "Ngày vào làm",
};

/** Giá trị nhạy cảm (mã số BHXH, số HĐLĐ) với người thiếu employee.read_sensitive: che toàn bộ ở server, hiện chỗ trống trung tính */
export const SENSITIVE_MASK = "•••••• (đã ẩn)";
export function maskSensitive<T extends string | null>(v: T): T | typeof SENSITIVE_MASK {
  return v ? SENSITIVE_MASK : v;
}

export function maskIdNumber(v: string): string {
  return v.length < 7 ? v : `${v.slice(0, 3)}${"•".repeat(v.length - 6)}${v.slice(-3)}`;
}
