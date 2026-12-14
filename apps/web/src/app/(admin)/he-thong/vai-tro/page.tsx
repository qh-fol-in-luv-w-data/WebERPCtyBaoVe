import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCtx } from "@/lib/data/context";
import { roleMatrix, roleMembers, ROLE_ORDER } from "@/lib/data/users";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { UserRoleTabs } from "../system-tabs";

export const metadata = { title: "Vai trò" };

/** H-5: ma trận quyền chỉ đọc. Bản demo không cho sửa quyền theo vai trò (đề xuất, chờ duyệt) */
export default async function RolesPage() {
  const ctx = await getCtx("system.admin");
  const groups = roleMembers(ctx);
  const matrix = roleMatrix();
  return (
    <>
      <PageHeader title="Người dùng & phân quyền" description="Sáu vai trò cố định. Mỗi người dùng có đúng một vai trò và một phạm vi." />
      <UserRoleTabs active="vai-tro" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <SectionCard key={g.role} id={g.role} title={`${g.label} (${g.members.length})`}>
            {g.members.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có ai.</p> : (
              <ul className="space-y-1 text-sm">
                {g.members.map((m) => (
                  <li key={m.id}><Link className="text-accent-foreground hover:underline" href={`/he-thong/nguoi-dung/${m.id}`}>{m.displayName}</Link>
                    <span className="text-muted-foreground"> · {m.scopeLabel}{m.status === "locked" ? " · đã khóa" : ""}</span></li>
                ))}
              </ul>
            )}
          </SectionCard>
        ))}
      </div>
      <SectionCard title="Ma trận quyền" description="Quyền cố định trong bản demo.">
          <Table data-testid="ma-tran-quyen" regionLabel="Ma trận quyền">
            <TableCaption className="sr-only">Quyền của từng vai trò theo module</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Module</TableHead>
                <TableHead scope="col">Quyền</TableHead>
                {ROLE_ORDER.map((r) => <TableHead key={r} scope="col" className="text-center">{ROLE_LABEL[r]}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {matrix.flatMap((m) => m.actions.map((a, i) => (
                <TableRow key={a.perm}>
                  {i === 0 && <TableCell rowSpan={m.actions.length} className="align-top font-medium">{m.label}</TableCell>}
                  <TableCell>{a.label}</TableCell>
                  {ROLE_ORDER.map((r) => (
                    <TableCell key={r} className="text-center">
                      {a.roles[r]
                        ? <Check role="img" aria-label="Có" className="mx-auto size-4 text-foreground" />
                        : <Minus role="img" aria-label="Không" className="mx-auto size-4 text-muted-foreground/50" />}
                    </TableCell>
                  ))}
                </TableRow>
              )))}
            </TableBody>
          </Table>
      </SectionCard>
    </>
  );
}
