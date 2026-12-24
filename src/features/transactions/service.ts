import type { createApiClient } from "../../lib/api/client.ts";

export type ApiClient = ReturnType<typeof createApiClient>;

export interface TransactionJournalView {
  journalId: string;
  type: string;
  date: string;
  order: number;
  description: string;
  amount: string;
  currencyCode: string;
  currencySymbol: string;
  decimalPlaces: number;
  foreignAmount: string | null;
  foreignCurrencyCode: string | null;
  foreignCurrencySymbol: string | null;
  foreignDecimalPlaces: number;
  sourceId: string;
  sourceName: string;
  sourceIban: string | null;
  sourceType: string;
  destinationId: string;
  destinationName: string;
  destinationIban: string | null;
  destinationType: string;
  budgetId: string | null;
  budgetName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  billId: string | null;
  billName: string | null;
  reconciled: boolean;
  notes: string | null;
  tags: readonly string[];
  internalReference: string | null;
  externalId: string | null;
  originalSource: string | null;
  recurrenceId: string | null;
  interestDate: string | null;
  bookDate: string | null;
  processDate: string | null;
  dueDate: string | null;
  paymentDate: string | null;
  invoiceDate: string | null;
  longitude: number | null;
  latitude: number | null;
  zoomLevel: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface TransactionGroupView {
  id: string;
  title: string;
  journals: readonly TransactionJournalView[];
}

export interface TransactionList {
  groups: readonly TransactionGroupView[];
  page: number;
  pageCount: number;
  total: number | null;
}

export interface AttachmentView {
  id: string;
  title: string;
  filename: string;
  mime: string;
  size: number;
  notes: string | null;
}

export interface PiggyEventView {
  id: string;
  piggyBankId: string | null;
  piggyBankName: string | null;
  amount: string;
  date: string | null;
  journalId: string | null;
}

export interface JournalLinkView {
  id: string;
  inwardId: string;
  outwardId: string;
  linkTypeId: string;
  notes: string | null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nullableText(value: unknown): string | null {
  const result = text(value);
  return result ? result : null;
}

function numberValue(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function nullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function bool(value: unknown): boolean {
  return value === true;
}

export function mapJournal(value: unknown): TransactionJournalView | null {
  const record = asRecord(value);
  const journalId = text(record.transaction_journal_id);
  if (!journalId) return null;
  return {
    journalId,
    type: text(record.type),
    date: text(record.date),
    order: numberValue(record.order, 1),
    description: text(record.description),
    amount: text(record.amount),
    currencyCode: text(record.currency_code),
    currencySymbol: text(record.currency_symbol),
    decimalPlaces: numberValue(record.currency_decimal_places, 2),
    foreignAmount: nullableText(record.foreign_amount),
    foreignCurrencyCode: nullableText(record.foreign_currency_code),
    foreignCurrencySymbol: nullableText(record.foreign_currency_symbol),
    foreignDecimalPlaces: numberValue(
      record.foreign_currency_decimal_places,
      2,
    ),
    sourceId: text(record.source_id),
    sourceName: text(record.source_name),
    sourceIban: nullableText(record.source_iban),
    sourceType: text(record.source_type),
    destinationId: text(record.destination_id),
    destinationName: text(record.destination_name),
    destinationIban: nullableText(record.destination_iban),
    destinationType: text(record.destination_type),
    budgetId: nullableText(record.budget_id),
    budgetName: nullableText(record.budget_name),
    categoryId: nullableText(record.category_id),
    categoryName: nullableText(record.category_name),
    billId: nullableText(record.bill_id),
    billName: nullableText(record.bill_name),
    reconciled: bool(record.reconciled),
    notes: nullableText(record.notes),
    tags: Array.isArray(record.tags)
      ? record.tags.filter((tag): tag is string => typeof tag === "string")
      : [],
    internalReference: nullableText(record.internal_reference),
    externalId: nullableText(record.external_id),
    originalSource: nullableText(record.original_source),
    recurrenceId: nullableText(record.recurrence_id),
    interestDate: nullableText(record.interest_date),
    bookDate: nullableText(record.book_date),
    processDate: nullableText(record.process_date),
    dueDate: nullableText(record.due_date),
    paymentDate: nullableText(record.payment_date),
    invoiceDate: nullableText(record.invoice_date),
    longitude: nullableNumber(record.longitude),
    latitude: nullableNumber(record.latitude),
    zoomLevel: nullableNumber(record.zoom_level),
    createdAt: nullableText(record.created_at),
    updatedAt: nullableText(record.updated_at),
  };
}

export function mapGroup(value: unknown): TransactionGroupView | null {
  const resource = asRecord(value);
  const id = text(resource.id);
  const attributes = asRecord(resource.attributes);
  if (!id) return null;
  const journals = Array.isArray(attributes.transactions)
    ? attributes.transactions
        .map(mapJournal)
        .filter(
          (journal): journal is TransactionJournalView => journal !== null,
        )
    : [];
  return {
    id,
    title:
      text(attributes.group_title) || journals[0]?.description || `Group ${id}`,
    journals,
  };
}

export function mapTransactionList(payload: unknown): TransactionList {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  const groups = data
    .map(mapGroup)
    .filter((group): group is TransactionGroupView => group !== null);
  const pagination = asRecord(asRecord(root.meta).pagination);
  return {
    groups,
    page: numberValue(pagination.current_page, 1),
    pageCount: Math.max(1, numberValue(pagination.total_pages, 1)),
    total:
      typeof pagination.total === "number" && Number.isFinite(pagination.total)
        ? pagination.total
        : null,
  };
}

export function mapSingleGroup(payload: unknown): TransactionGroupView | null {
  return mapGroup(asRecord(payload).data);
}

export function mapAttachments(payload: unknown): AttachmentView[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const id = text(resource.id);
    const attributes = asRecord(resource.attributes);
    const title = text(attributes.title);
    if (!id || !title) return [];
    return [
      {
        id,
        title,
        filename: text(attributes.filename),
        mime: text(attributes.mime),
        size: numberValue(attributes.size),
        notes: nullableText(attributes.notes),
      },
    ];
  });
}

export function mapPiggyEvents(payload: unknown): PiggyEventView[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const id = text(resource.id);
    const attributes = asRecord(resource.attributes);
    if (!id) return [];
    return [
      {
        id,
        piggyBankId: nullableText(attributes.piggy_bank_id),
        piggyBankName:
          nullableText(attributes.name) ??
          nullableText(attributes.piggy_bank_name),
        amount: text(attributes.amount),
        date: nullableText(attributes.date),
        journalId: nullableText(attributes.transaction_journal_id),
      },
    ];
  });
}

export function mapJournalLinks(payload: unknown): JournalLinkView[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const id = text(resource.id);
    const attributes = asRecord(resource.attributes);
    if (!id) return [];
    return [
      {
        id,
        inwardId: text(attributes.inward_id),
        outwardId: text(attributes.outward_id),
        linkTypeId: text(attributes.link_type_id),
        notes: nullableText(attributes.notes),
      },
    ];
  });
}

export async function listTransactions(
  client: ApiClient,
  options: {
    type?: string;
    start?: string;
    end?: string;
    page?: number;
    limit?: number;
  } = {},
): Promise<TransactionList> {
  const response = await client.request("transactions.index", {
    query: {
      limit: options.limit ?? 25,
      page: options.page ?? 1,
      type: options.type ?? "default",
      ...(options.start ? { start: options.start } : {}),
      ...(options.end ? { end: options.end } : {}),
    },
  });
  return mapTransactionList(response.data);
}

export async function getTransactionGroup(
  client: ApiClient,
  id: string,
): Promise<TransactionGroupView | null> {
  const response = await client.request("transactions.show", {
    pathParameters: { transactionGroup: id },
  });
  return mapSingleGroup(response.data);
}

export async function getTransactionJournalGroup(
  client: ApiClient,
  journalId: string,
): Promise<TransactionGroupView | null> {
  const response = await client.request("transaction-journals.show", {
    pathParameters: { transactionJournal: journalId },
  });
  return mapSingleGroup(response.data);
}

export async function getTransactionAttachments(
  client: ApiClient,
  groupId: string,
): Promise<AttachmentView[]> {
  const response = await client.request("transactions.attachments", {
    pathParameters: { transactionGroup: groupId },
  });
  return mapAttachments(response.data);
}

export async function getTransactionPiggyEvents(
  client: ApiClient,
  groupId: string,
): Promise<PiggyEventView[]> {
  const response = await client.request("transactions.piggy-bank-events", {
    pathParameters: { transactionGroup: groupId },
  });
  return mapPiggyEvents(response.data);
}

export async function getJournalLinks(
  client: ApiClient,
  journalId: string,
): Promise<JournalLinkView[]> {
  const response = await client.request("transaction-journals.links", {
    pathParameters: { transactionJournal: journalId },
  });
  return mapJournalLinks(response.data);
}

export function mapCurrencyOptions(
  payload: unknown,
): { code: string; name: string }[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const attributes = asRecord(resource.attributes);
    const code = text(attributes.code);
    const name = text(attributes.name);
    return code && name ? [{ code, name }] : [];
  });
}
