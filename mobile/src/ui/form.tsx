import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import type { ApiClient } from "../lib/api";
import { useChange } from "../lib/query";
import { Button, SubHead } from "./kit";
import { Screen } from "./screen";
import { Confirm } from "./sheet";
import { goBack } from "../lib/go-back";

/** Title, fields, one save button, and deleting at the end. */
export function FormScreen({
  title,
  change,
  onSave,
  saved,
  remove,
  children,
}: {
  title: string;
  change: ReturnType<typeof useChange>;
  onSave: (client: ApiClient) => Promise<unknown>;
  saved: string;
  remove?: {
    label: string;
    text: string;
    done: string;
    /** Where to go: past the page of what is now gone. */
    to: "/plan" | "/accounts" | "/rules" | "/recurring" | "/sorting";
    run: (client: ApiClient) => Promise<unknown>;
  };
  children: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <Screen
      header={<SubHead title={title} close />}
      footer={
        <Button
          kind="primary"
          label="Save"
          busy={change.busy}
          onPress={() =>
            void change
              .run(onSave, saved)
              .then((result) => result.ok && goBack())
          }
        />
      }
    >
      {children}
      {remove ? (
        <>
          <Button
            kind="danger"
            label={remove.label}
            onPress={() => setAsking(true)}
          />
          <Confirm
            open={asking}
            onClose={() => setAsking(false)}
            title={`${remove.label}?`}
            text={remove.text}
            label={remove.label}
            busy={change.busy}
            onConfirm={() =>
              void change.run(remove.run, remove.done).then((result) => {
                setAsking(false);
                if (result.ok) router.dismissTo(remove.to);
              })
            }
          />
        </>
      ) : null}
    </Screen>
  );
}
