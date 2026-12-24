import { getToday } from "@/lib/today";
import type { ApiClient } from "@/features/transactions/service";
import type { EntryOptions } from "./draft";
import { loadEntryOptions as loadOptions } from "./options";

export { NotConnectedError, requireClient } from "@/lib/form-action";

export async function loadEntryOptions(
  client: ApiClient,
): Promise<EntryOptions> {
  return loadOptions(client, await getToday());
}
