import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listCourses } from "@/lib/data/training-admin";
import { can } from "@/lib/domain/permissions";
import { createCourseAction } from "../actions";
import { CourseTable } from "../tables";
import { asOptions, CATEGORY_LABEL, TrainingTabs } from "../training-tabs";

export const metadata = { title: "Khóa học" };

export default async function CoursesPage() {
  const ctx = await getCtx("training.read");
  return (
    <>
      <PageHeader title="Đào tạo" description="Khóa học gồm bài học và một bài kiểm tra cuối khóa." actions={can(ctx.user, "training.manage") ? (
        <FormDialog title="Tạo khóa học" description="Khóa mới ở trạng thái Đang soạn cho tới khi phát hành." trigger={<Button>Tạo khóa học</Button>}>
          <SchemaForm schemaKey="trainingCourse" submitLabel="Tạo khóa học" successMessage="Đã tạo khóa học" defaults={{ code: "", name: "", category: "", description: "" }} action={createCourseAction}
            fields={[{ name: "code", label: "Mã khóa", type: "text", required: true, hint: "2 chữ cái và 2 chữ số, ví dụ PC02" }, { name: "category", label: "Nhóm nội dung", type: "select", required: true, options: asOptions(CATEGORY_LABEL) }, { name: "name", label: "Tên khóa học", type: "text", required: true, span: 6 }, { name: "description", label: "Mô tả", type: "textarea" }]} />
        </FormDialog>
      ) : undefined} />
      <TrainingTabs active="khoa-hoc" />
      <CourseTable rows={listCourses(ctx)} />
    </>
  );
}
