import type { createApiClient } from "../../lib/api/client.ts";

export type ApiClient = ReturnType<typeof createApiClient>;
export interface CategoryRecord {
  id: string;
  name: string;
  notes: string | null;
}
export interface TagRecord {
  id: string;
  tag: string;
  description: string | null;
  date: string | null;
}
export interface ObjectGroupRecord {
  id: string;
  title: string;
  order: number;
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
  const v = text(value);
  return v || null;
}
function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function mapCategories(payload: unknown): CategoryRecord[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const attributes = asRecord(resource.attributes);
    const id = text(resource.id);
    const name = text(attributes.name);
    return id && name
      ? [{ id, name, notes: nullableText(attributes.notes) }]
      : [];
  });
}
export function mapCategory(payload: unknown): CategoryRecord | null {
  return mapCategories({ data: [asRecord(payload).data] })[0] ?? null;
}
export function mapTags(payload: unknown): TagRecord[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const attributes = asRecord(resource.attributes);
    const id = text(resource.id);
    const tag = text(attributes.tag);
    return id && tag
      ? [
          {
            id,
            tag,
            description: nullableText(attributes.description),
            date: nullableText(attributes.date),
          },
        ]
      : [];
  });
}
export function mapTag(payload: unknown): TagRecord | null {
  return mapTags({ data: [asRecord(payload).data] })[0] ?? null;
}
export function mapObjectGroups(payload: unknown): ObjectGroupRecord[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const attributes = asRecord(resource.attributes);
    const id = text(resource.id);
    const title = text(attributes.title);
    return id && title ? [{ id, title, order: num(attributes.order) }] : [];
  });
}

export async function listCategories(
  client: ApiClient,
): Promise<CategoryRecord[]> {
  const r = await client.request("categories.index", {
    query: { limit: 1000 },
  });
  return mapCategories(r.data);
}
export async function getCategory(
  client: ApiClient,
  id: string,
): Promise<CategoryRecord | null> {
  const r = await client.request("categories.show", {
    pathParameters: { category: id },
  });
  return mapCategory(r.data);
}
export async function listTags(client: ApiClient): Promise<TagRecord[]> {
  const r = await client.request("tags.index", { query: { limit: 1000 } });
  return mapTags(r.data);
}
export async function getTag(
  client: ApiClient,
  tag: string,
): Promise<TagRecord | null> {
  const r = await client.request("tags.show", {
    pathParameters: { tagOrId: tag },
  });
  return mapTag(r.data);
}
export async function listObjectGroups(
  client: ApiClient,
): Promise<ObjectGroupRecord[]> {
  const r = await client.request("object-groups.index", {
    query: { limit: 1000 },
  });
  return mapObjectGroups(r.data);
}
