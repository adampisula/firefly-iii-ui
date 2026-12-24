/** Checks on the address someone types for their Firefly. */
export type AddressResult =
  | { ok: true; origin: string; insecure: boolean }
  | { ok: false; message: string };

export function readAddress(input: string): AddressResult {
  const typed = input.trim();
  if (!typed)
    return { ok: false, message: "Enter the address of your Firefly." };
  const parts =
    /^(?:(https?):\/\/)?([a-z0-9.-]+|\[[0-9a-f:]+\])(:\d{1,5})?((?:\/[^\s?#@]*)?)$/i.exec(
      typed,
    );
  if (!parts || (typed.includes("://") && !parts[1]))
    return {
      ok: false,
      message: "Enter an address such as https://firefly.example.com.",
    };
  const scheme = (parts[1] ?? "https").toLowerCase();
  // People paste the page they are on; Firefly itself may live in a folder.
  const folder = parts[4]
    .replace(/\/(?:api(?:\/v1)?|login|home|profile|dashboard).*$/, "")
    .replace(/\/+$/, "");
  return {
    ok: true,
    origin: `${scheme}://${parts[2].toLowerCase()}${parts[3] ?? ""}${folder}`,
    insecure: scheme === "http",
  };
}
