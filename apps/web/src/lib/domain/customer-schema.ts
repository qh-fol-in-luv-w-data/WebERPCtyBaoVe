import { z } from "zod";
import { requiredDate } from "./action-schema";
import { isRealDate } from "./time";

const yesNo = z.enum(["co", "khong"], { error: "Chọn Có hoặc Không" }).transform((v) => v === "co");
const legal = {
  name: z.string().trim().min(3, "Nhập tên khách hàng").max(200, "Tên tối đa 200 ký tự"),
  taxCode: z.string().trim().regex(/^\d{10}(-\d{3})?$/, "Mã số thuế gồm 10 số, hoặc 10 số kèm -3 số chi nhánh"),
  address: z.string().trim().min(3, "Nhập địa chỉ").max(300, "Địa chỉ tối đa 300 ký tự"),
};
export const customerCreateSchema = z.object({ ...legal, branchId: z.string().min(1, "Chọn chi nhánh phụ trách") });
export const customerLegalSchema = z.object({ ...legal, status: z.enum(["active", "inactive"], { error: "Chọn trạng thái" }) });
export const customerContactSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên").max(100, "Họ tên tối đa 100 ký tự"),
  jobTitle: z.string().trim().min(2, "Nhập chức vụ").max(100, "Chức vụ tối đa 100 ký tự"),
  email: z.email({ error: "Email chưa đúng, ví dụ ten@congty.vn" }),
  phone: z.string().trim().regex(/^0\d{9,10}$/, "Số điện thoại gồm 10–11 số, bắt đầu bằng 0"),
  receiveDailyReport: yesNo,
  receiveSurvey: yesNo,
});
export const siteCreateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên mục tiêu").max(200, "Tên mục tiêu tối đa 200 ký tự"),
  address: legal.address,
  branchId: z.string().min(1, "Chọn chi nhánh quản lý"),
  lat: z.coerce.number({ error: "Vĩ độ là số, ví dụ 21.03" }).min(8, "Vĩ độ Việt Nam từ 8 đến 24").max(24, "Vĩ độ Việt Nam từ 8 đến 24"),
  lng: z.coerce.number({ error: "Kinh độ là số, ví dụ 105.79" }).min(102, "Kinh độ Việt Nam từ 102 đến 110").max(110, "Kinh độ Việt Nam từ 102 đến 110"),
});
export const projectCreateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên dự án").max(200, "Tên dự án tối đa 200 ký tự"),
  serviceType: z.string().trim().min(2, "Nhập loại dịch vụ").max(100, "Loại dịch vụ tối đa 100 ký tự"),
  startDate: requiredDate("Chọn ngày bắt đầu"),
  endDate: z.string().refine((v) => v === "" || isRealDate(v), "Ngày không hợp lệ").transform((v) => v || null),
  siteIds: z.array(z.string()).min(1, "Chọn ít nhất 1 mục tiêu"),
}).superRefine((v, ctx) => {
  if (v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Ngày kết thúc phải sau ngày bắt đầu" });
});

export const CUSTOMER_FORM_SCHEMAS = { customerCreate: customerCreateSchema, customerLegal: customerLegalSchema, customerContact: customerContactSchema, siteCreate: siteCreateSchema, projectCreate: projectCreateSchema } as const;
