"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

/** Modal dialog on desktop, bottom sheet on phones. Mounted means open. */
export function Sheet({
  title,
  onClose,
  keepOpen,
  children,
}: {
  title: string;
  onClose: () => void;
  /** When true, a click outside does not discard typed input. */
  keepOpen?: () => boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="k-sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !keepOpen?.()) onClose();
      }}
    >
      <div className="k-sheet__head">
        <h2 id={titleId}>{title}</h2>
        <button
          className="k-btn k-btn--ghost k-btn--icon"
          type="button"
          aria-label="Close"
          onClick={onClose}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="k-sheet__body">{children}</div>
    </dialog>
  );
}

/** Asks before something that cannot be undone. */
export function ConfirmButton({
  label,
  title,
  children,
  confirmLabel,
  icon = "trash",
  className = "k-btn k-btn--danger",
  onConfirm,
}: {
  label: string;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  icon?: string;
  className?: string;
  onConfirm: () => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  return (
    <>
      <button className={className} type="button" onClick={() => setOpen(true)}>
        <Icon name={icon} size={17} />
        {label}
      </button>
      {open ? (
        <Sheet title={title} onClose={() => setOpen(false)}>
          <div className="k-form">
            <div>{children}</div>
            <div className="k-actions k-actions--end">
              <button
                className="k-btn k-btn--ghost"
                type="button"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button
                className="k-btn k-btn--danger"
                type="button"
                disabled={working}
                onClick={async () => {
                  setWorking(true);
                  await onConfirm();
                  setWorking(false);
                  setOpen(false);
                }}
              >
                {working ? "Working…" : confirmLabel}
              </button>
            </div>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
