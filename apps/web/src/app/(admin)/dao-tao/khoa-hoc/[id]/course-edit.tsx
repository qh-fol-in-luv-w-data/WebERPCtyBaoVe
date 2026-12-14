"use client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SchemaForm } from "@/components/patterns/schema-form";
import type { ActionResult } from "@/lib/data/errors";
import type { EditedCourse } from "@/lib/data/training-admin";

/** Sau khi sửa: khóa đã có người học thì nội dung mới nằm ở phiên bản mới, chuyển màn hình sang phiên bản đó và giữ tab đang mở (Q15) */
export function useCourseSaved(courseId: string) {
  const router = useRouter();
  return (res: EditedCourse) => {
    if (res.courseId === courseId) { router.refresh(); return; }
    toast.info(`Khóa đã có người học nên đã tạo phiên bản ${res.version}. Người đang học giữ phiên bản cũ.`);
    router.push(`/dao-tao/khoa-hoc/${res.courseId}${window.location.search}`);
  };
}

type Props = Omit<React.ComponentProps<typeof SchemaForm>, "action"> & { courseId: string; action: (values: Record<string, unknown>) => Promise<ActionResult<EditedCourse>> };
export function CourseForm({ courseId, action, ...props }: Props) {
  const saved = useCourseSaved(courseId);
  return <SchemaForm {...props} action={async (v) => {
    const res = await action(v);
    if (res.ok) saved(res.data);
    return res;
  }} />;
}
