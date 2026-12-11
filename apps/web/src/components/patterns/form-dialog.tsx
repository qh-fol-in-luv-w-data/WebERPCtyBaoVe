"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FormHostContext } from "./form-host";

export function FormDialog({ title, description, trigger, children, size = "dialog" }: { title: string; description?: string; trigger: React.ReactNode; children: React.ReactNode; size?: "dialog" | "sheet" }) {
  const [open, setOpen] = useState(false);
  const body = <FormHostContext.Provider value={{ close: () => setOpen(false) }}>{children}</FormHostContext.Provider>;
  if (size === "sheet") {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[480px]">
          <SheetHeader><SheetTitle>{title}</SheetTitle>{description && <SheetDescription>{description}</SheetDescription>}</SheetHeader>
          <div className="px-4 pb-6">{body}</div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
