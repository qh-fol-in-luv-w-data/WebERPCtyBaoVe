import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { branchOptions, listCustomers } from "@/lib/data/customers";
import { can } from "@/lib/domain/permissions";
import { createCustomerAction } from "./actions";
import { CustomerTable } from "./customer-table";

export const metadata = { title: "Khách hàng" };

export default async function CustomersPage() {
  const ctx = await getCtx("site.read");
  const branches = branchOptions(ctx);
  return (
    <>
      <PageHeader title="Khách hàng" description="Khách hàng có chi nhánh phụ trách hoặc mục tiêu trong phạm vi đang xem." actions={can(ctx.user, "customer.write") ? (
        <FormDialog title="Thêm khách hàng" trigger={<Button>Thêm khách hàng</Button>}>
          <SchemaForm schemaKey="customerCreate" submitLabel="Thêm khách hàng" successMessage="Đã thêm khách hàng" defaults={{ name: "", taxCode: "", address: "", branchId: branches.length === 1 ? branches[0]!.value : "" }} action={createCustomerAction}
            fields={[{ name: "name", label: "Tên khách hàng", type: "text", required: true, span: 6 }, { name: "taxCode", label: "Mã số thuế", type: "text", required: true }, { name: "branchId", label: "Chi nhánh phụ trách", type: "select", required: true, options: branches }, { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 }]} />
        </FormDialog>
      ) : undefined} />
      <CustomerTable rows={listCustomers(ctx)} />
    </>
  );
}
