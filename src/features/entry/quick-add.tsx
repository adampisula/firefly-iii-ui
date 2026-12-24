"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AddRequest } from "@/components/shell/bus";
import { Sheet } from "@/components/kit/sheet";
import { toast } from "@/components/kit/toast";
import { Notice } from "@/components/kit/page";
import { deleteEntriesAction } from "./actions";
import { startDraft, type EntryOptions } from "./draft";
import { EntryEditor } from "./entry-editor";

export function QuickAdd({
  request,
  onClose,
}: {
  request: AddRequest;
  onClose: () => void;
}) {
  const router = useRouter();
  const [options, setOptions] = useState<EntryOptions | null>(null);
  const [failed, setFailed] = useState("");
  const [round, setRound] = useState(0);
  const [next, setNext] = useState(request);
  const dirty = useRef(false);

  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/entry/options", { signal: abort.signal })
      .then(async (response) => {
        const body: unknown = await response.json();
        if (response.ok) setOptions(body as EntryOptions);
        else setFailed((body as { error?: string }).error ?? "Could not load.");
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setFailed("Could not load your accounts. Check the connection.");
      });
    return () => abort.abort();
  }, [round]);

  return (
    <Sheet
      title="Add transaction"
      onClose={onClose}
      keepOpen={() => dirty.current}
    >
      {failed ? (
        <Notice tone="bad">{failed}</Notice>
      ) : options ? (
        <EntryEditor
          key={round}
          options={options}
          initial={startDraft(options, next)}
          allowAnother
          onCancel={onClose}
          onDirty={() => {
            dirty.current = true;
          }}
          onSaved={(result, another) => {
            dirty.current = false;
            router.refresh();
            const id = result.id;
            toast(result.message, {
              action: id
                ? {
                    label: "Undo",
                    run: () => {
                      void deleteEntriesAction([id]).then((undone) => {
                        toast(
                          undone.ok ? "Transaction removed" : undone.message,
                          {
                            tone: undone.ok ? "good" : "bad",
                          },
                        );
                        router.refresh();
                      });
                    },
                  }
                : undefined,
            });
            if (another) {
              setNext(request);
              setOptions(null);
              setRound((value) => value + 1);
            } else onClose();
          }}
        />
      ) : (
        <div className="k-form" role="status" aria-label="Loading">
          {[44, 64, 44, 44].map((height, index) => (
            <div key={index} className="k-skeleton" style={{ height }} />
          ))}
        </div>
      )}
    </Sheet>
  );
}
