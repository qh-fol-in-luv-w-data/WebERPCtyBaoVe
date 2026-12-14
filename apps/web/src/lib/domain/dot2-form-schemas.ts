import { ACTION_FORM_SCHEMAS } from "./action-schema";
import { CUSTOMER_FORM_SCHEMAS } from "./customer-schema";
import { INCIDENT_FORM_SCHEMAS } from "./incident-schema";
import { SURVEY_FORM_SCHEMAS } from "./survey-schema";
import { TRAINING_FORM_SCHEMAS } from "./training-schema";
import { WEEKLY_FORM_SCHEMAS } from "./weekly-schema";

/** Thêm form mới cho một module: thêm khóa vào bảng `*_FORM_SCHEMAS` trong file schema của module đó, không sửa file này */
export const DOT2_FORM_SCHEMAS = {
  ...ACTION_FORM_SCHEMAS, ...INCIDENT_FORM_SCHEMAS, ...WEEKLY_FORM_SCHEMAS, ...TRAINING_FORM_SCHEMAS, ...SURVEY_FORM_SCHEMAS, ...CUSTOMER_FORM_SCHEMAS,
} as const;
