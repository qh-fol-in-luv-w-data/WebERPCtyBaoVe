"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Loader2, Lock, LockOpen, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { applyServerErrors, selectClass } from "@/components/patterns/schema-form";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { userSchema } from "@/lib/domain/dot3-schemas";
import type { RoleCode } from "@/lib/domain/types";
import { createUserAction, resetUserPasswordAction, setUserLockedAction, updateUserAction } from "../actions";

type Opt = { value: string; label: string };
export interface UserFormProps {
  roles: { value: RoleCode; label: string; scopeType: "company" | "branch" | "site" }[];
  scopes: { company: Opt[]; branch: Opt[]; site: Opt[] };
  employees: Opt[];
}
export interface UserDefaults { username: string; displayName: string; role: RoleCode | ""; scopeKey: string; employeeId: string }
const ORDER = ["username", "displayName", "role", "scopeKey", "employeeId"];

/** Form người dùng: danh sách phạm vi đổi theo vai trò (H-1). Đăng nhập demo không dùng mật khẩu */
function UserForm({ id, defaults, opts }: { id?: string; defaults: UserDefaults; opts: UserFormProps }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({ resolver: zodResolver(userSchema as never) as unknown as Resolver<FieldValues>, defaultValues: defaults });
  useUnsavedWarning(form.formState.isDirty && !pending);
  const role = useWatch({ control: form.control, name: "role" }) as RoleCode | "";
  const scopeType = opts.roles.find((r) => r.value === role)?.scopeType;
  const scopeOptions = scopeType ? opts.scopes[scopeType] : [];
  const err = (k: string) => form.formState.errors[k]?.message as string | undefined;
  const aria = (k: string) => ({ "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-loi` : undefined });
  const roleField = form.register("role", {
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
      const t = opts.roles.find((r) => r.value === e.target.value)?.scopeType;
      const list = t ? opts.scopes[t] : [];
      const cur = form.getValues("scopeKey") as string;
      if (!list.some((o) => o.value === cur)) form.setValue("scopeKey", list.length === 1 ? list[0]!.value : "", { shouldDirty: true });
    },
  });
  const onSubmit = form.handleSubmit(() => start(async () => {
    const values = form.getValues();
    const res = id ? await updateUserAction(id, values) : await createUserAction(values);
    if (!res.ok) { if (res.fieldErrors) applyServerErrors(form, res.fieldErrors, ORDER); else toast.error(res.error); return; }
    toast.success(id ? "Đã lưu tài khoản. Quyền mới có hiệu lực ở lần tải trang kế tiếp." : "Đã tạo tài khoản");
    form.reset(values);
    close();
    if (!id && res.data && typeof res.data === "object" && "id" in res.data) router.push(`/he-thong/nguoi-dung/${(res.data as { id: string }).id}`);
    else router.refresh();
  }));
  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-6 gap-4">
      <div className="col-span-6 sm:col-span-3"><Field label="Tên đăng nhập" htmlFor="username" required error={err("username")} hint={id ? "Không đổi được tên đăng nhập." : "Chữ thường không dấu, số, dấu chấm."}>
        <Input id="username" autoComplete="off" readOnly={!!id} {...aria("username")} {...form.register("username")} />
      </Field></div>
      <div className="col-span-6 sm:col-span-3"><Field label="Tên hiển thị" htmlFor="displayName" required error={err("displayName")}>
        <Input id="displayName" autoComplete="off" {...aria("displayName")} {...form.register("displayName")} />
      </Field></div>
      <div className="col-span-6 sm:col-span-3"><Field label="Vai trò" htmlFor="role" required error={err("role")}>
        <select id="role" className={selectClass} {...aria("role")} {...roleField}>
          <option value="">Chọn…</option>
          {opts.roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </Field></div>
      <div className="col-span-6 sm:col-span-3"><Field label="Phạm vi" htmlFor="scopeKey" required error={err("scopeKey")} hint={role ? undefined : "Chọn vai trò trước."}>
        <select id="scopeKey" className={selectClass} disabled={!role} {...aria("scopeKey")} {...form.register("scopeKey")}>
          <option value="">Chọn…</option>
          {scopeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field></div>
      <div className="col-span-6"><Field label="Hồ sơ nhân viên" htmlFor="employeeId" required={role === "guard" || role === "site_commander"} error={err("employeeId")}
        hint="Bắt buộc với chỉ huy và bảo vệ. Chỉ hiện nhân viên đang làm việc chưa có tài khoản.">
        <select id="employeeId" className={selectClass} {...aria("employeeId")} {...form.register("employeeId")}>
          <option value="">Không gắn</option>
          {opts.employees.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field></div>
      <div className="col-span-6 flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" disabled={pending} onClick={() => { form.reset(defaults); close(); }}>Hủy</Button>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{id ? "Lưu thay đổi" : "Tạo tài khoản"}</Button>
      </div>
    </form>
  );
}

export function UserDialog({ id, defaults, opts }: { id?: string; defaults?: UserDefaults; opts: UserFormProps }) {
  return (
    <FormDialog title={id ? "Sửa tài khoản" : "Thêm người dùng"} size="sheet"
      description={id ? "Đổi vai trò hoặc phạm vi có hiệu lực ở lần tải trang kế tiếp của người đó." : "Tài khoản mới dùng mật khẩu khởi tạo mặc định Baove@2026."}
      trigger={id ? <Button variant="outline"><Pencil aria-hidden className="size-4" />Sửa</Button> : <Button><Plus aria-hidden className="size-4" />Thêm người dùng</Button>}>
      <UserForm id={id} opts={opts} defaults={defaults ?? { username: "", displayName: "", role: "", scopeKey: "", employeeId: "" }} />
    </FormDialog>
  );
}

export function LockButton({ id, username, locked, block }: { id: string; username: string; locked: boolean; block: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (lock: boolean) => start(async () => {
    const res = await setUserLockedAction(id, lock);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(lock ? `Đã khóa ${username}` : `Đã mở khóa ${username}`);
    router.refresh();
  });
  if (locked) return <Button variant="outline" disabled={pending} onClick={() => run(false)}><LockOpen aria-hidden className="size-4" />Mở khóa</Button>;
  if (block) return (
    <span className="grid gap-1">
      <Button variant="outline" disabled aria-describedby="khoa-ly-do"><Lock aria-hidden className="size-4" />Khóa tài khoản</Button>
      <span id="khoa-ly-do" className="text-[13px] text-muted-foreground">{block}</span>
    </span>
  );
  return (
    <ConfirmDialog title={`Khóa tài khoản ${username}?`} description="Người này bị đưa về trang đăng nhập ở thao tác kế tiếp và không đăng nhập lại được cho tới khi mở khóa." confirmLabel="Khóa" destructive
      trigger={<Button variant="outline" disabled={pending}><Lock aria-hidden className="size-4" />Khóa tài khoản</Button>} onConfirm={() => run(true)} />
  );
}

export function ResetPasswordDialog({ id, username }: { id: string; username: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await resetUserPasswordAction(id, { newPassword });
      if (!res.ok) {
        setError(res.fieldErrors?.newPassword ?? res.error);
        return;
      }
      toast.success(`Đã đặt lại mật khẩu cho ${username}`);
      setNewPassword("");
      setError(null);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setNewPassword(""); setError(null); } }}>
      <DialogTrigger asChild>
        <Button variant="outline"><KeyRound aria-hidden className="size-4" />Đặt lại mật khẩu</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Đặt lại mật khẩu cho {username}</DialogTitle>
          <DialogDescription>Nhập mật khẩu mới (tối thiểu 8 ký tự). Tài khoản sẽ đăng nhập bằng mật khẩu này ở lần kế tiếp.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Mật khẩu mới" htmlFor={`reset-pw-${id}`} required error={error ?? undefined}>
            <Input
              id={`reset-pw-${id}`}
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setError(null); }}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Hủy</Button>
            <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Lưu mật khẩu mới</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
