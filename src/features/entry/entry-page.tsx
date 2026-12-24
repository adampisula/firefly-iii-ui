"use client";

import { useRouter } from "next/navigation";
import { toast } from "@/components/kit/toast";
import type { EntryDraft, EntryOptions } from "./draft";
import { EntryEditor } from "./entry-editor";

/** The editor as a page of its own, for deep links, edits and copies. */
export function EntryPage({
  options,
  initial,
  back,
}: {
  options: EntryOptions;
  initial: EntryDraft;
  back: string;
}) {
  const router = useRouter();
  return (
    <EntryEditor
      options={options}
      initial={initial}
      onCancel={() => router.push(back)}
      onSaved={(result) => {
        toast(result.message);
        router.push(result.id ? `/transactions/${result.id}` : back);
        router.refresh();
      }}
    />
  );
}
