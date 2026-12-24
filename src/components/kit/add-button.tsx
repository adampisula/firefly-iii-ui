"use client";

import { Icon } from "@/components/ui/icon";
import { openAdd, type AddRequest } from "@/components/shell/bus";

export function AddButton({
  label = "Add transaction",
  request,
  primary = false,
  small = false,
}: {
  label?: string;
  request?: AddRequest;
  primary?: boolean;
  small?: boolean;
}) {
  return (
    <button
      className={`k-btn${primary ? " k-btn--primary" : ""}${small ? " k-btn--sm" : ""}`}
      type="button"
      onClick={() => openAdd(request)}
    >
      <Icon name="plus" size={small ? 15 : 17} />
      {label}
    </button>
  );
}
