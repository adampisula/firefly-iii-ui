"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { CardHead } from "@/components/kit/page";
import { Combobox } from "@/components/kit/combobox";
import { ConfirmButton } from "@/components/kit/sheet";
import { toast } from "@/components/kit/toast";
import { Icon } from "@/components/ui/icon";
import { deleteEntriesAction } from "@/features/entry/actions";
import type { FeedItem } from "./feed";
import {
  attachFileAction,
  linkTransactionsAction,
  removeAttachmentAction,
  setReconciledAction,
  unlinkAction,
  type Outcome,
} from "./detail-actions";

function useOutcome() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (work: () => Promise<Outcome>, then?: () => void) =>
    startTransition(async () => {
      const result = await work().catch(() => ({
        ok: false,
        message: "The connection dropped. Reload to see what was saved.",
      }));
      toast(result.message, { tone: result.ok ? "good" : "bad" });
      if (result.ok) then?.();
      router.refresh();
    });
  return [pending, run] as const;
}

export function DetailActions({
  id,
  title,
  editable,
  reconciled,
}: {
  id: string;
  title: string;
  editable: boolean;
  reconciled: boolean;
}) {
  const router = useRouter();
  const [pending, run] = useOutcome();
  return (
    <div className="k-actions">
      {editable ? (
        <>
          <Link
            className="k-btn k-btn--primary"
            href={`/transactions/${id}/edit`}
          >
            <Icon name="edit" size={17} />
            Edit
          </Link>
          <Link className="k-btn" href={`/transactions/new?copy=${id}`}>
            Copy
          </Link>
          <button
            className="k-btn"
            type="button"
            aria-pressed={reconciled}
            disabled={pending}
            title="Checked against your bank statement"
            onClick={() => run(() => setReconciledAction(id, !reconciled))}
          >
            <Icon name={reconciled ? "check" : "lock"} size={17} />
            {reconciled ? "Checked" : "Mark as checked"}
          </button>
        </>
      ) : null}
      <ConfirmButton
        label="Delete"
        title="Delete this transaction?"
        confirmLabel="Delete"
        onConfirm={async () => {
          const result = await deleteEntriesAction([id]);
          toast(result.message, { tone: result.ok ? "good" : "bad" });
          if (result.ok) router.push("/transactions");
        }}
      >
        “{title}” will be removed and account balances will change. This cannot
        be undone.
      </ConfirmButton>
    </div>
  );
}

export function FilesCard({
  journalId,
  files,
}: {
  journalId: string;
  files: readonly { id: string; title: string; detail: string }[];
}) {
  const [pending, run] = useOutcome();
  const input = useRef<HTMLInputElement>(null);
  return (
    <section className="k-card">
      <CardHead title="Files" note="Receipts, invoices, warranties">
        <button
          className="k-btn k-btn--sm"
          type="button"
          disabled={pending}
          onClick={() => input.current?.click()}
        >
          <Icon name="upload" size={16} />
          {pending ? "Working…" : "Attach a file"}
        </button>
      </CardHead>
      <input
        ref={input}
        className="k-sr"
        type="file"
        tabIndex={-1}
        aria-label="File to attach"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const form = new FormData();
          form.set("file", file);
          event.target.value = "";
          run(() => attachFileAction(journalId, form));
        }}
      />
      {files.length === 0 ? (
        <p className="k-hint">No files yet.</p>
      ) : (
        <ul className="k-list k-lines">
          {files.map((file) => (
            <li key={file.id}>
              <a href={`/api/attachments/${file.id}/download`}>{file.title}</a>
              <span className="k-muted k-small">{file.detail}</span>
              <ConfirmButton
                className="k-btn k-btn--ghost k-btn--sm"
                label="Delete"
                title="Delete this file?"
                confirmLabel="Delete file"
                onConfirm={() => run(() => removeAttachmentAction(file.id))}
              >
                “{file.title}” will be permanently removed.
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function LinksCard({
  journalId,
  links,
  phrases,
}: {
  journalId: string;
  links: readonly { id: string; phrase: string; href: string; title: string }[];
  phrases: readonly { value: string; label: string }[];
}) {
  const [pending, run] = useOutcome();
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState(phrases[0]?.value ?? "");
  const [text, setText] = useState("");
  const [other, setOther] = useState("");
  const [found, setFound] = useState<FeedItem[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function search(value: string) {
    setText(value);
    setOther("");
    clearTimeout(timer.current);
    if (value.trim().length < 2) return;
    timer.current = setTimeout(async () => {
      const response = await fetch(
        `/api/find?q=${encodeURIComponent(value.trim())}`,
      ).catch(() => null);
      if (response?.ok)
        setFound(
          ((await response.json()) as { transactions: FeedItem[] })
            .transactions,
        );
    }, 200);
  }

  return (
    <section className="k-card">
      <CardHead
        title="Related transactions"
        note="Such as a purchase and its refund"
      >
        {open || phrases.length === 0 ? null : (
          <button
            className="k-btn k-btn--sm"
            type="button"
            onClick={() => setOpen(true)}
          >
            Link one
          </button>
        )}
      </CardHead>
      {links.length > 0 ? (
        <ul className="k-list k-lines">
          {links.map((link) => (
            <li key={link.id}>
              <span className="k-muted">{link.phrase}</span>
              <Link href={link.href}>{link.title}</Link>
              <button
                className="k-btn k-btn--ghost k-btn--sm"
                type="button"
                disabled={pending}
                onClick={() => run(() => unlinkAction(link.id))}
              >
                Unlink
              </button>
            </li>
          ))}
        </ul>
      ) : open ? null : (
        <p className="k-hint">Nothing linked.</p>
      )}
      {open ? (
        <form
          className="k-form"
          onSubmit={(event) => {
            event.preventDefault();
            const [type, direction] = phrase.split(":");
            run(
              () =>
                linkTransactionsAction(
                  journalId,
                  other,
                  type,
                  direction === "outward" ? "outward" : "inward",
                ),
              () => {
                setOpen(false);
                setText("");
              },
            );
          }}
        >
          <div className="k-row">
            <div className="k-field">
              <label htmlFor="link-phrase">This transaction</label>
              <select
                className="k-input"
                id="link-phrase"
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
              >
                {phrases.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="k-field">
              <label htmlFor="link-other">Other transaction</label>
              <Combobox
                id="link-other"
                value={text}
                placeholder="Search by name"
                options={found.map((item) => ({
                  value: item.id,
                  label: item.title,
                  hint: `${item.date} · ${item.party}`,
                }))}
                onChange={search}
                onPick={(option) => {
                  setText(option.label);
                  setOther(option.value);
                }}
              />
            </div>
          </div>
          <div className="k-actions k-actions--end">
            <button
              className="k-btn k-btn--ghost"
              type="button"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button
              className="k-btn"
              type="submit"
              disabled={!other || pending}
            >
              Link
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
