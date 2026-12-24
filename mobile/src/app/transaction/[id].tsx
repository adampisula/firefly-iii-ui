import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { loadBudgetMonth } from "../../../../src/features/budgets/month.ts";
import { setReconciled } from "../../../../src/features/entry/writes.ts";
import { toFeedItem } from "../../../../src/features/transactions/feed.ts";
import {
  getTransactionAttachments,
  getTransactionGroup,
  type AttachmentView,
} from "../../../../src/features/transactions/service.ts";
import { absolute } from "../../../../src/lib/finance/decimal.ts";
import { longDay, resolvePeriod } from "../../../../src/lib/period.ts";
import { openFile } from "@/lib/open-file";
import { ratioOf } from "@/lib/plan";
import { useChange, useRead } from "@/lib/query";
import { sendReceipt } from "@/lib/receipt";
import { removeTransactions } from "@/lib/remove";
import { today } from "@/lib/today";
import { CategoryPicker } from "@/screens/category-picker";
import { PhotoSheet } from "@/screens/entry";
import { useColors } from "@/theme";
import { Icon, iconFor } from "@/ui/icon";
import {
  Bar,
  Button,
  Card,
  Fact,
  Item,
  Money,
  Press,
  Row,
  Section,
  SubHead,
  T,
  Tile,
  useMoneyText,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { Confirm } from "@/ui/sheet";
import { toast } from "@/ui/toast";
import { goBack } from "@/lib/go-back";

const EDITABLE = ["withdrawal", "deposit", "transfer"];

export default function Transaction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const money = useMoneyText();
  const read = useRead(["transaction", id], (client) =>
    getTransactionGroup(client, id),
  );
  const files = useRead(["transaction", id, "files"], (client) =>
    getTransactionAttachments(client, id),
  );
  const group = read.data;
  const item = group ? toFeedItem(group) : null;
  const first = group?.journals[0];
  const month = resolvePeriod(item?.date.slice(0, 7), today());
  const budgets = useRead(
    ["budget-lines", month.key],
    (client) => loadBudgetMonth(client, month),
    { enabled: Boolean(first?.budgetId) },
  );
  const [sorting, setSorting] = useState(false);
  const [adding, setAdding] = useState(false);
  const { run, busy } = useChange();

  const line = budgets.data?.find(
    (entry) => entry.budget.id === first?.budgetId && entry.limit,
  );
  const editable = item !== null && EDITABLE.includes(item.type);
  const split = (item?.splits ?? 0) > 1;
  const payee =
    item?.type === "withdrawal"
      ? first?.destinationName
      : item?.type === "deposit"
        ? first?.sourceName
        : null;

  return (
    <Screen reads={[read, files]}>
      <SubHead title="Transaction">
        {editable ? (
          <Press
            onPress={() =>
              router.push({ pathname: "/add", params: { id: item.id } })
            }
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <T weight="700" color={c.accent}>
              Edit
            </T>
          </Press>
        ) : null}
      </SubHead>
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {() =>
          !item || !first || !group ? (
            <T muted>This transaction no longer exists.</T>
          ) : (
            <>
              <View style={{ alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Tile
                  icon={iconFor(item.category ?? item.title, item.type)}
                  tone={c.accent}
                />
                <T size={18} weight="600" style={{ textAlign: "center" }}>
                  {split || item.type === "transfer" ? item.title : item.party}
                </T>
                <Money
                  size={44}
                  weight="700"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  amount={item.amount}
                  code={item.currencyCode}
                  places={item.decimalPlaces}
                  plus={item.type === "deposit"}
                />
                {item.foreign ? (
                  <Money
                    muted
                    amount={item.foreign.amount}
                    code={item.foreign.currencyCode}
                    places={item.foreign.decimalPlaces}
                  />
                ) : null}
                <T size={15} muted>
                  {longDay(item.date)}
                </T>
              </View>
              <Card style={{ paddingVertical: 4 }}>
                {item.type === "transfer" ? (
                  <>
                    <Fact first label="From">
                      {first.sourceName}
                    </Fact>
                    <Fact label="To">{first.destinationName}</Fact>
                  </>
                ) : (
                  <Fact
                    first
                    label={item.type === "deposit" ? "Arrived in" : "Paid from"}
                  >
                    {item.account}
                  </Fact>
                )}
                {editable && item.type !== "transfer" && !split ? (
                  <Fact label="Category" onPress={() => setSorting(true)}>
                    <T weight="600" color={item.category ? c.ink : c.warn}>
                      {item.category ?? "Choose one"}
                    </T>
                  </Fact>
                ) : null}
                {!split && item.title !== item.party ? (
                  <Fact label="Description">{item.title}</Fact>
                ) : null}
                {!split && item.budget ? (
                  <Fact label="Budget">{item.budget}</Fact>
                ) : null}
                {item.bill ? <Fact label="Bill">{item.bill}</Fact> : null}
                {item.tags.length > 0 ? (
                  <Fact label="Tags">{item.tags.join(", ")}</Fact>
                ) : null}
                {!split && first.notes ? (
                  <Fact label="Notes">{first.notes}</Fact>
                ) : null}
                <Fact label="Statement">
                  {item.reconciled ? "Checked" : "Not checked yet"}
                </Fact>
              </Card>
              {split ? (
                <>
                  <Section title={`${item.splits} parts`} />
                  <Card style={{ paddingVertical: 6 }}>
                    {group.journals.map((row) => (
                      <Item
                        key={row.journalId}
                        icon={iconFor(row.categoryName ?? row.description)}
                        title={row.description}
                        note={[
                          row.categoryName ?? "No category",
                          row.budgetName,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        end={
                          <Money
                            weight="600"
                            amount={absolute(row.amount)}
                            code={row.currencyCode}
                            places={row.decimalPlaces}
                          />
                        }
                      />
                    ))}
                  </Card>
                </>
              ) : null}
              <Files files={files.data ?? []} onAdd={() => setAdding(true)} />
              {editable && !split && payee && item.category ? (
                <Card style={{ paddingVertical: 6 }}>
                  <Item
                    icon="rule"
                    tone={c.accent}
                    title={`Always use ${item.category} for ${payee}`}
                    note="Makes a rule for new transactions"
                    onPress={() =>
                      router.push({
                        pathname: "/rule/edit",
                        params: { payee, category: item.category },
                      })
                    }
                    end={<Icon name="right" size={18} color={c.muted} />}
                  />
                </Card>
              ) : null}
              {line?.left && line.limit ? (
                <Card style={{ gap: 8 }}>
                  <T size={15} weight="600">
                    {line.left.startsWith("-")
                      ? `${money(absolute(line.left), line.currencyCode, line.decimalPlaces)} over in ${line.budget.name}`
                      : `${money(line.left, line.currencyCode, line.decimalPlaces)} left in ${line.budget.name}`}
                  </T>
                  <Bar
                    ratio={ratioOf(line.spent, line.limit.amount)}
                    tone={line.left.startsWith("-") ? c.bad : undefined}
                  />
                </Card>
              ) : null}
              {editable ? (
                <>
                  <Row>
                    <Button
                      icon="copy"
                      label="Add again"
                      style={{ flex: 1 }}
                      onPress={() =>
                        router.push({
                          pathname: "/add",
                          params: { copy: item.id },
                        })
                      }
                    />
                    <Button
                      icon="check"
                      label={item.reconciled ? "Uncheck" : "Mark checked"}
                      busy={busy}
                      style={{ flex: 1 }}
                      onPress={() =>
                        void run(
                          (client) =>
                            setReconciled(client, item.id, !item.reconciled),
                          item.reconciled
                            ? "No longer marked as checked"
                            : "Marked as checked",
                        )
                      }
                    />
                  </Row>
                  <Button
                    kind="danger"
                    label="Delete transaction"
                    onPress={() => {
                      removeTransactions([item.id], payee ?? item.title);
                      goBack();
                    }}
                  />
                </>
              ) : null}
              <CategoryPicker
                ids={sorting ? [item.id] : null}
                onClose={() => setSorting(false)}
              />
              <PhotoSheet
                open={adding}
                onClose={() => setAdding(false)}
                onChange={(photo) => {
                  if (photo)
                    void run(
                      (client) => sendReceipt(client, first.journalId, photo),
                      "Photo added",
                    );
                }}
              />
            </>
          )
        }
      </Loaded>
    </Screen>
  );
}

const size = (bytes: number) =>
  bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} kB`;

function Files({
  files,
  onAdd,
}: {
  files: readonly AttachmentView[];
  onAdd: () => void;
}) {
  const c = useColors();
  const { run, busy } = useChange();
  const [dropping, setDropping] = useState<AttachmentView>();
  return (
    <Card style={{ paddingVertical: 6 }}>
      {files.map((file) => (
        <Item
          key={file.id}
          icon="clip"
          title={file.title}
          note={size(file.size)}
          onPress={() =>
            void openFile(file).catch(() =>
              toast("That file could not be opened.", { bad: true }),
            )
          }
          end={
            <Press
              onPress={() => setDropping(file)}
              accessibilityLabel={`Delete ${file.title}`}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="trash" size={20} color={c.muted} />
            </Press>
          }
        />
      ))}
      <Item
        icon="camera"
        tone={c.accent}
        title={files.length > 0 ? "Add another photo" : "Add a receipt"}
        onPress={onAdd}
      />
      <Confirm
        open={dropping !== undefined}
        onClose={() => setDropping(undefined)}
        title="Delete this file?"
        text={`${dropping?.title ?? ""} is removed from Firefly for good.`}
        label="Delete file"
        busy={busy}
        onConfirm={() => {
          const file = dropping;
          if (!file) return;
          void run(
            (client) =>
              client.request("attachments.delete", {
                pathParameters: { attachment: file.id },
              }),
            "File deleted",
          ).then(() => setDropping(undefined));
        }}
      />
    </Card>
  );
}
