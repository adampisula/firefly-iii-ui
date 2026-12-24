import type { AddRequest } from "@/features/entry/draft";

/** Lets any page open the shell's dialogs without passing props around. */
const ADD = "ff:add";
const PALETTE = "ff:palette";

export type { AddRequest };

export function openAdd(request: AddRequest = {}) {
  window.dispatchEvent(new CustomEvent(ADD, { detail: request }));
}

export function onShellEvents(handlers: {
  add: (request: AddRequest) => void;
  palette: () => void;
}) {
  const add = (event: Event) =>
    handlers.add((event as CustomEvent<AddRequest>).detail);
  window.addEventListener(ADD, add);
  window.addEventListener(PALETTE, handlers.palette);
  return () => {
    window.removeEventListener(ADD, add);
    window.removeEventListener(PALETTE, handlers.palette);
  };
}
