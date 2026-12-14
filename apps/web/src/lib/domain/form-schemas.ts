import { conductSchema, createEmployeeSchema, qualificationSchema, SECTION_SCHEMAS } from "./employee-schema";
import { DOT2_FORM_SCHEMAS } from "./dot2-form-schemas";
import { DOT3_FORM_SCHEMAS } from "./dot3-schemas";
import { patrolPointSchema } from "./patrol-schema";
import { approveReportSchema, reportLinkSchema } from "./report-schema";

export const FORM_SCHEMAS = {
  ...SECTION_SCHEMAS,
  create: createEmployeeSchema,
  qualification: qualificationSchema,
  conduct: conductSchema,
  patrolPoint: patrolPointSchema,
  approveReport: approveReportSchema,
  reportLink: reportLinkSchema,
  ...DOT2_FORM_SCHEMAS,
  ...DOT3_FORM_SCHEMAS,
} as const;
export type FormSchemaKey = keyof typeof FORM_SCHEMAS;
