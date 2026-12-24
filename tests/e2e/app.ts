import { test as base, expect, type Page } from "@playwright/test";
import { API_URL, requireToken } from "../../scripts/dev/config.mjs";

const token = requireToken();

/** Direct calls to the disposable backend, to prepare, verify and clean up. */
export async function api<T = { data: never }>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${API_URL}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(
      `${method} ${path}: ${response.status} ${await response.text()}`,
    );
  return (response.status === 204 ? null : await response.json()) as T;
}

interface Resource {
  id: string;
  attributes: Record<string, unknown> & {
    transactions?: Record<string, unknown>[];
  };
}
export type One = { data: Resource };
export type Many = { data: Resource[] };

export const today = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** A name nothing else uses, so tests never touch the demo data. */
export const unique = (label: string) =>
  `E2E ${label} ${Math.random().toString(36).slice(2, 8)}`;

export async function addExpense(
  description: string,
  extra: Record<string, unknown> = {},
): Promise<string> {
  const result = await api<One>("POST", "transactions", {
    apply_rules: false,
    transactions: [
      {
        type: "withdrawal",
        date: today(),
        amount: "9.99",
        description,
        source_name: "Everyday checking",
        destination_name: "E2E shop",
        ...extra,
      },
    ],
  });
  return result.data.id;
}

export async function expense(id: string) {
  const result = await api<One>("GET", `transactions/${id}`);
  return result.data.attributes.transactions![0];
}

export const test = base.extend<{ page: Page }>({
  page: async ({ page }, provide) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    const login = await page.request.post("/api/auth/session", {
      data: { pat: token },
    });
    expect(login.ok()).toBe(true);
    await provide(page);
    expect(problems).toEqual([]);
  },
});

export { expect };

export const saved = (page: Page, message: string | RegExp) =>
  expect(page.getByRole("status").getByText(message).last()).toBeVisible();
