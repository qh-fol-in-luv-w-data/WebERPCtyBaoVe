"use client";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormHostContext } from "./form-host";
import { SectionCard } from "./section-card";

export function EditableSection({ id, title, description, canEdit, editLabel, view, form }: {
  id: string; title: string; description?: string; canEdit: boolean; editLabel?: string; view: React.ReactNode; form?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <SectionCard id={id} title={title} description={description}
      action={canEdit && form && !editing ? (
        <Button variant="link" size="sm" className="h-7 px-0" onClick={() => setEditing(true)} aria-label={editLabel ?? `Sửa ${title.toLowerCase()}`}>
          <Pencil aria-hidden className="size-3.5" />Sửa
        </Button>
      ) : undefined}>
      {editing ? <FormHostContext.Provider value={{ close: () => setEditing(false) }}>{form}</FormHostContext.Provider> : view}
    </SectionCard>
  );
}
