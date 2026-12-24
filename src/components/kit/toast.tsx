"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";

interface Toast {
  id: number;
  message: string;
  tone: "good" | "bad";
  action?: { label: string; run: () => void };
}

let toasts: readonly Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: readonly Toast[] = [];

function publish(next: readonly Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export function dismissToast(id: number) {
  publish(toasts.filter((toast) => toast.id !== id));
}

/** Errors stay until dismissed; confirmations leave on their own. */
export function toast(
  message: string,
  options: { tone?: "good" | "bad"; action?: Toast["action"] } = {},
) {
  const id = nextId++;
  const tone = options.tone ?? "good";
  publish([...toasts.slice(-2), { id, message, tone, action: options.action }]);
  if (tone === "good")
    setTimeout(() => dismissToast(id), options.action ? 9000 : 4500);
}

export function Toaster() {
  const items = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
    () => EMPTY,
  );
  return (
    <div className="k-toasts" role="status" aria-live="polite">
      {items.map((item) => (
        <div className="k-toast" key={item.id}>
          <Icon
            name={item.tone === "good" ? "check" : "alert"}
            size={18}
            style={{ color: `var(--${item.tone})`, flex: "none" }}
          />
          <span>{item.message}</span>
          {item.action ? (
            <button
              className="k-btn k-btn--sm"
              type="button"
              onClick={() => {
                item.action?.run();
                dismissToast(item.id);
              }}
            >
              {item.action.label}
            </button>
          ) : null}
          <button
            className="k-btn k-btn--ghost k-btn--sm k-btn--icon"
            type="button"
            aria-label="Dismiss message"
            onClick={() => dismissToast(item.id)}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
