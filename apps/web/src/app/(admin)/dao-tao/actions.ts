"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import * as t from "@/lib/data/training-admin";
import type { Ctx } from "@/lib/data/types";

type Values = Record<string, unknown>;
async function run<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const res = await withCtx(fn);
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createPathAction(v: Values) { return run((ctx) => t.createPath(ctx, v)); }
export async function addPathCourseAction(id: string, v: Values) { return run((ctx) => t.addPathCourse(ctx, id, v)); }
export async function assignPathAction(id: string, v: Values) { return run((ctx) => t.assignPath(ctx, id, v)); }
export async function createCourseAction(v: Values) { return run((ctx) => t.createCourse(ctx, v)); }
export async function updateCourseAction(id: string, v: Values) { return run((ctx) => t.updateCourse(ctx, id, v)); }
export async function publishCourseAction(id: string) { return run((ctx) => t.publishCourse(ctx, id)); }
export async function assignCourseAction(id: string, v: Values) { return run((ctx) => t.assignCourse(ctx, id, v)); }
export async function addLessonAction(id: string, v: Values) { return run((ctx) => t.addLesson(ctx, id, v)); }
export async function updateLessonAction(id: string, lessonId: string, v: Values) { return run((ctx) => t.updateLesson(ctx, id, lessonId, v)); }
export async function removeLessonAction(id: string, lessonId: string) { return run((ctx) => t.removeLesson(ctx, id, lessonId)); }
export async function quizSettingsAction(id: string, v: Values) { return run((ctx) => t.updateQuizSettings(ctx, id, v)); }
export async function addQuestionAction(id: string, v: Values) { return run((ctx) => t.addQuestion(ctx, id, v)); }
export async function updateQuestionAction(id: string, questionId: string, v: Values) { return run((ctx) => t.updateQuestion(ctx, id, questionId, v)); }
export async function removeQuestionAction(id: string, questionId: string) { return run((ctx) => t.removeQuestion(ctx, id, questionId)); }
