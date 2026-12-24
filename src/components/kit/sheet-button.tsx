"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { SheetClose } from "./form";
import { Sheet } from "./sheet";

/** Opens a form in a sheet, so lists stay lists. */
export function SheetButton({
  label,
  title,
  icon = "plus",
  className = "k-btn",
  children,
}: {
  label: string;
  title?: string;
  icon?: string | null;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} type="button" onClick={() => setOpen(true)}>
        {icon ? <Icon name={icon} size={17} /> : null}
        {label}
      </button>
      {open ? (
        <Sheet
          title={title ?? label}
          onClose={() => setOpen(false)}
          keepOpen={() => true}
        >
          <SheetClose value={() => setOpen(false)}>{children}</SheetClose>
        </Sheet>
      ) : null}
    </>
  );
}
