import { useState } from "react";
import { View } from "react-native";
import { entryTotal } from "../../../src/features/entry/draft.ts";
import {
  toFeedItem,
  type FeedItem,
} from "../../../src/features/transactions/feed.ts";
import { negate } from "../../../src/lib/finance/decimal.ts";
import { duplicateOf, storeEntry } from "../../../src/features/entry/writes.ts";
import { getTransactionGroup } from "../../../src/features/transactions/service.ts";
import { friendlyDay } from "../../../src/lib/period.ts";
import {
  discardWaiting,
  findSame,
  useOutbox,
  type Waiting,
} from "@/lib/outbox";
import { useChange } from "@/lib/query";
import { useSession } from "@/lib/session";
import { today } from "@/lib/today";
import { FeedList } from "@/ui/feed";
import { iconFor } from "@/ui/icon";
import { Button, Card, Item, Money, Row, Section, T } from "@/ui/kit";
import { Confirm, Sheet } from "@/ui/sheet";

/** Payments added without a connection. Sent one by one, by hand. */
export function WaitingList() {
  const session = useSession();
  const all = useOutbox().filter((item) => item.identity === session?.identity);
  const [same, setSame] = useState<{ item: Waiting; found: FeedItem[] }>();
  const [dropping, setDropping] = useState<Waiting>();
  const { run, busy } = useChange();
  if (all.length === 0) return null;

  const send = async (item: Waiting, known = false) => {
    setSame(undefined);
    let found: FeedItem[] = [];
    const result = await run(async (client) => {
      if (!known) found = await findSame(client, item.draft);
      if (found.length > 0) return;
      try {
        await storeEntry(client, item.draft, {
          applyRules: true,
          allowDuplicate: known,
        });
      } catch (error) {
        // The search above only compares totals, so it misses split payments.
        const twin = duplicateOf(error);
        const group = twin ? await getTransactionGroup(client, twin) : null;
        const seen = group && toFeedItem(group);
        if (!seen) throw error;
        found = [seen];
        return;
      }
      await discardWaiting(item.id);
    });
    if (result.ok && found.length > 0) setSame({ item, found });
  };

  return (
    <>
      <Section title="Waiting on this phone" />
      {all.map((item) => {
        const row = item.draft.rows[0];
        const total = entryTotal(item.draft.rows);
        return (
          <Card key={item.id} style={{ paddingTop: 6 }}>
            <Item
              icon={iconFor(row.category || row.payee, item.draft.type)}
              title={row.payee || row.description || "Transfer"}
              note={`Not sent to Firefly yet · ${friendlyDay(item.draft.date, today())}`}
              warn
              end={
                <Money
                  weight="600"
                  amount={
                    item.draft.type === "withdrawal" ? negate(total) : total
                  }
                  code={item.code}
                  places={item.places}
                />
              }
            />
            <Row style={{ marginTop: 8 }}>
              <Button
                label="Discard"
                onPress={() => setDropping(item)}
                style={{ flex: 1 }}
              />
              <Button
                label="Review and send"
                busy={busy}
                onPress={() => void send(item)}
                style={{ flex: 1.4 }}
              />
            </Row>
          </Card>
        );
      })}
      <T size={14} muted style={{ paddingHorizontal: 4 }}>
        Nothing is sent by itself, so a payment is never added twice.
      </T>
      <Sheet
        open={same !== undefined}
        onClose={() => setSame(undefined)}
        title="Is this the same payment?"
      >
        <T muted>
          Firefly already has this amount on that day. It may have arrived after
          all.
        </T>
        <Card style={{ paddingVertical: 6 }}>
          <View pointerEvents="none">
            <FeedList items={same?.found ?? []} />
          </View>
        </Card>
        <Button
          kind="primary"
          label="Yes, remove the one waiting"
          onPress={() => {
            if (same) void discardWaiting(same.item.id);
            setSame(undefined);
          }}
        />
        <Button
          label="No, add it as well"
          onPress={() => {
            if (same) void send(same.item, true);
          }}
        />
      </Sheet>
      <Confirm
        open={dropping !== undefined}
        onClose={() => setDropping(undefined)}
        title="Discard this payment?"
        text="It was never sent to Firefly and cannot be brought back."
        label="Discard"
        onConfirm={() => {
          if (dropping) void discardWaiting(dropping.id);
          setDropping(undefined);
        }}
      />
    </>
  );
}
