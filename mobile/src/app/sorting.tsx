import { router } from "expo-router";
import { useState } from "react";
import {
  listCategories,
  listTags,
} from "../../../src/features/classification/service.ts";
import { FormProblem } from "../../../src/lib/forms.ts";
import { useChange, useRead } from "@/lib/query";
import { useColors } from "@/theme";
import { Field } from "@/ui/fields";
import { Icon, iconFor } from "@/ui/icon";
import {
  Button,
  Card,
  Empty,
  IconButton,
  Item,
  Segments,
  SubHead,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { Confirm, SearchBox, Sheet } from "@/ui/sheet";

type Kind = "category" | "tag";
interface Entry {
  id: string;
  name: string;
}

export default function Sorting() {
  const c = useColors();
  const [kind, setKind] = useState<Kind>("category");
  const [words, setWords] = useState("");
  const [editing, setEditing] = useState<Entry | null>(null);
  const read = useRead(
    ["sorting", kind],
    async (client): Promise<Entry[]> =>
      (kind === "category"
        ? await listCategories(client)
        : (await listTags(client)).map((tag) => ({ id: tag.id, name: tag.tag }))
      ).sort((left, right) => left.name.localeCompare(right.name)),
    { keep: true },
  );
  return (
    <Screen reads={[read]}>
      <SubHead title="Categories and tags">
        <IconButton
          bare
          icon="plus"
          label={kind === "category" ? "Add a category" : "Add a tag"}
          onPress={() => setEditing({ id: "", name: "" })}
        />
      </SubHead>
      <Segments<Kind>
        options={[
          { value: "category", label: "Categories" },
          { value: "tag", label: "Tags" },
        ]}
        value={kind}
        onChange={setKind}
      />
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {(entries) => (
          <>
            {entries.length > 12 ? (
              <SearchBox
                value={words}
                onChange={setWords}
                placeholder="Search"
              />
            ) : null}
            {entries.length === 0 ? (
              <Empty
                icon="tag"
                title={
                  kind === "category" ? "No categories yet" : "No tags yet"
                }
                text="You can also type a new name while adding a transaction."
              />
            ) : (
              <Card style={{ paddingVertical: 6 }}>
                {entries
                  .filter((entry) =>
                    entry.name
                      .toLowerCase()
                      .includes(words.trim().toLowerCase()),
                  )
                  .map((entry) => (
                    <Item
                      key={entry.id}
                      icon={kind === "category" ? iconFor(entry.name) : "tag"}
                      title={entry.name}
                      onPress={() =>
                        router.navigate({
                          pathname: "/activity",
                          params: {
                            category: "",
                            budget: "",
                            tag: "",
                            accountId: "",
                            [kind]: entry.name,
                            month: "all",
                            at: String(Date.now()),
                          },
                        })
                      }
                      end={
                        <IconButton
                          bare
                          icon="edit"
                          label={`Edit ${entry.name}`}
                          color={c.muted}
                          onPress={() => setEditing(entry)}
                        />
                      }
                    />
                  ))}
              </Card>
            )}
          </>
        )}
      </Loaded>
      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing?.id
            ? `Edit ${editing.name}`
            : kind === "category"
              ? "New category"
              : "New tag"
        }
      >
        {editing ? (
          <NameForm
            key={editing.id}
            kind={kind}
            entry={editing}
            onDone={() => setEditing(null)}
          />
        ) : (
          <Icon name="tag" color="transparent" />
        )}
      </Sheet>
    </Screen>
  );
}

function NameForm({
  kind,
  entry,
  onDone,
}: {
  kind: Kind;
  entry: Entry;
  onDone: () => void;
}) {
  const [name, setName] = useState(entry.name);
  const [asking, setAsking] = useState(false);
  const { run, busy, errors } = useChange();
  const category = kind === "category";
  const save = () =>
    run(
      async (client) => {
        const wanted = name.trim();
        if (!wanted)
          throw new FormProblem("Give it a name.", { name: "Give it a name." });
        const body = category ? { name: wanted } : { tag: wanted };
        if (category)
          await (entry.id
            ? client.request("categories.update", {
                pathParameters: { category: entry.id },
                body,
              })
            : client.request("categories.store", { body }));
        else
          await (entry.id
            ? client.request("tags.update", {
                pathParameters: { tagOrId: entry.id },
                body,
              })
            : client.request("tags.store", { body }));
      },
      entry.id ? "Saved" : `${name.trim()} added`,
    );
  return (
    <>
      <Field
        label="Name"
        value={name}
        onChange={setName}
        error={errors.name ?? errors.tag}
        autoFocus
      />
      <Button
        kind="primary"
        label="Save"
        busy={busy}
        onPress={() => void save().then(({ ok }) => ok && onDone())}
      />
      {entry.id ? (
        <Button kind="danger" label="Delete" onPress={() => setAsking(true)} />
      ) : null}
      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title={`Delete ${entry.name}?`}
        text={`The transactions stay, without this ${kind}.`}
        label="Delete"
        busy={busy}
        onConfirm={() =>
          void run(
            (client) =>
              category
                ? client.request("categories.delete", {
                    pathParameters: { category: entry.id },
                  })
                : client.request("tags.delete", {
                    pathParameters: { tagOrId: entry.id },
                  }),
            `${entry.name} deleted`,
          ).then(({ ok }) => {
            setAsking(false);
            if (ok) onDone();
          })
        }
      />
    </>
  );
}
