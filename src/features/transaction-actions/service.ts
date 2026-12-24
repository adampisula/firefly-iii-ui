import type { ApiClient as TransactionApiClient } from "../transactions/service.ts";

export interface LinkType {
  id: string;
  name: string;
  inward: string;
  outward: string;
  /** Firefly's own four cannot be changed. */
  editable: boolean;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function mapLinkTypes(payload: unknown): LinkType[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const id = text(resource.id);
    const attributes = asRecord(resource.attributes);
    const name = text(attributes.name);
    if (!id || !name) return [];
    return [
      {
        id,
        name,
        inward: text(attributes.inward),
        outward: text(attributes.outward),
        editable: attributes.editable !== false,
      },
    ];
  });
}

export async function listLinkTypes(
  client: TransactionApiClient,
): Promise<LinkType[]> {
  const response = await client.request("link-types.index", {
    query: { limit: 100 },
  });
  return mapLinkTypes(response.data);
}
