import {
  snapshot,
  writeRows,
  type FieldSnapshot,
} from "../../../src/features/entry/writes.ts";
import { getTransactionGroup } from "../../../src/features/transactions/service.ts";
import type { ApiClient } from "@/lib/api";
import { useChoices } from "@/lib/loaders";
import { useChange } from "@/lib/query";
import { iconFor } from "@/ui/icon";
import { Picker } from "@/ui/sheet";

async function restore(client: ApiClient, snapshots: readonly FieldSnapshot[]) {
  for (const item of snapshots) {
    const group = await getTransactionGroup(client, item.groupId);
    if (group)
      await writeRows(client, group, (journalId) =>
        item.rows.find((row) => row.journalId === journalId),
      );
  }
}

/** Chooses one category for one or more transactions, with undo. */
export function CategoryPicker({
  ids,
  onClose,
  onDone,
}: {
  ids: readonly string[] | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const choices = useChoices();
  const { run } = useChange();
  const pick = (category: string) => {
    if (!ids) return;
    const before: FieldSnapshot[] = [];
    void run(
      async (client) => {
        for (const id of ids) {
          const group = await getTransactionGroup(client, id);
          if (!group) continue;
          await writeRows(client, group, () => ({ category }));
          before.push(snapshot(group));
        }
      },
      {
        text: `${category}${ids.length > 1 ? ` for ${ids.length}` : ""}`,
        label: "Undo",
        undo: () => void run((client) => restore(client, before), "Undone"),
      },
    ).then(({ ok }) => ok && onDone?.());
  };
  return (
    <Picker
      open={ids !== null}
      onClose={onClose}
      title={ids && ids.length > 1 ? `Category for ${ids.length}` : "Category"}
      options={(choices.data?.categories ?? []).map((name) => ({
        value: name,
        label: name,
        icon: iconFor(name),
      }))}
      onPick={pick}
      create={(name) => `New category “${name}”`}
    />
  );
}
