export type Key =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "."
  | "del"
  | "+";

/** What the amount becomes after a key. Holds "12.50" or a sum "12.50+3". */
export function pressKey(now: string, key: Key, places: number): string {
  if (key === "del") return now.slice(0, -1);
  if (key === "+") return /\d$/.test(now) && now.length < 40 ? `${now}+` : now;
  const at = now.lastIndexOf("+") + 1;
  const part = now.slice(at);
  const head = now.slice(0, at);
  if (key === ".") {
    if (places === 0 || part.includes(".")) return now;
    return `${head}${part || "0"}.`;
  }
  const fraction = part.split(".")[1];
  if (fraction !== undefined && fraction.length >= places) return now;
  if (fraction === undefined && part.length >= 10) return now;
  return `${head}${part === "0" ? "" : part}${key}`;
}
