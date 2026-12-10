import { conductSchema, createEmployeeSchema, qualificationSchema, SECTION_SCHEMAS } from "./employee-schema";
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
} as const;
export type FormSchemaKey = keyof typeof FORM_SCHEMAS;
