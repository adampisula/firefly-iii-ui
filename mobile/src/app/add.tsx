import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  draftFromGroup,
  startDraft,
  type EntryDraft,
  type EntryType,
} from "../../../src/features/entry/draft.ts";
import { getTransactionGroup } from "../../../src/features/transactions/service.ts";
import { useChoices } from "@/lib/loaders";
import { useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { Entry, LAST_ACCOUNT } from "@/screens/entry";
import { SubHead, T } from "@/ui/kit";
import { Loaded, Screen } from "@/ui/screen";

/** New by default; `id` edits one, `copy` starts from one. */
export default function Add() {
  const params = useLocalSearchParams<{
    id?: string;
    copy?: string;
    split?: string;
    type?: EntryType;
    payee?: string;
    category?: string;
    amount?: string;
    billId?: string;
    accountId?: string;
  }>();
  const from = params.id ?? params.copy;
  const choices = useChoices();
  const group = useRead(
    ["transaction", from],
    (client) => getTransactionGroup(client, from ?? ""),
    { enabled: Boolean(from) },
  );
  const [last, setLast] = useState<string | null>();
  useEffect(() => {
    AsyncStorage.getItem(LAST_ACCOUNT).then(setLast, () => setLast(null));
  }, []);

  if (!choices.data || (from && !group.data) || last === undefined)
    return (
      <Screen>
        <SubHead title="New transaction" close />
        <Loaded read={choices.data ? group : choices}>{() => null}</Loaded>
      </Screen>
    );

  let start: EntryDraft | null = startDraft(
    { ...choices.data, today: today() },
    {
      type: params.type,
      payee: params.payee,
      category: params.category,
      amount: params.amount,
      billId: params.billId,
      accountId: params.accountId ?? last ?? undefined,
    },
  );
  if (from && group.data) {
    start = draftFromGroup(group.data);
    if (start && params.copy)
      start = {
        ...start,
        groupId: undefined,
        date: today(),
        rows: start.rows.map((row) => ({ ...row, journalId: undefined })),
      };
  }
  if (!start)
    return (
      <Screen>
        <SubHead title="Transaction" close />
        <T muted>Firefly made this one itself, so it cannot be changed here.</T>
      </Screen>
    );
  return (
    <Entry
      start={start}
      options={choices.data}
      touched={Boolean(from ?? params.accountId)}
    />
  );
}
