import { conductSchema, createEmployeeSchema, qualificationSchema, SECTION_SCHEMAS } from "./employee-schema";

export const FORM_SCHEMAS = {
  ...SECTION_SCHEMAS,
  create: createEmployeeSchema,
  qualification: qualificationSchema,
  conduct: conductSchema,
} as const;
export type FormSchemaKey = keyof typeof FORM_SCHEMAS;
