import {
  addExpense,
  api,
  expect,
  expense,
  saved,
  test,
  today,
  unique,
  type Many,
  type One,
} from "./app.ts";

test("a budget from start to finish", async ({ page }) => {
  const name = unique("Budget");
  await page.goto("/budgets");
  await page.getByRole("button", { name: "Add budget" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill(name);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add budget" })
    .click();
  await saved(page, /added/i);
  const budgets = await api<Many>("GET", "budgets?limit=100");
  const id = budgets.data.find((item) => item.attributes.name === name)!.id;
  try {
    await page.goto("/budgets");
    await page.getByRole("button", { name: `${name}: Set a limit` }).click();
    await page.getByLabel(`${name} limit in EUR`).fill("500");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: `Change the ${name} limit of` }),
    ).toContainText("€500.00");
    // Opening it again must show 500, not a mangled number.
    await page
      .getByRole("button", { name: `Change the ${name} limit of` })
      .click();
    await expect(page.getByLabel(`${name} limit in EUR`)).toHaveValue("500");
    await page.keyboard.press("Escape");

    await page.goto(`/budgets/${id}`);
    await page.getByRole("button", { name: "Edit" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Name").fill(`${name} b`);
    await sheet.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `${name} b`,
    );
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete budget" }).click();
    await expect(page).toHaveURL(/\/budgets$/);
  } finally {
    await api("DELETE", `budgets/${id}`).catch(() => null);
  }
  const left = await api<Many>("GET", "budgets?limit=100");
  expect(left.data.some((item) => item.id === id)).toBe(false);
});

test("a subscription can be added, paid and removed", async ({ page }) => {
  const name = unique("Magazine");
  await page.goto("/subscriptions");
  await page.getByRole("button", { name: "Add subscription" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name").fill(name);
  await sheet
    .getByLabel(/amount/i)
    .first()
    .fill("7,95");
  await sheet.getByRole("button", { name: "Add subscription" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const id = page.url().split("/").pop()!;
  let payment = "";
  try {
    await page.getByRole("button", { name: "Add payment" }).click();
    const add = page.getByRole("dialog", { name: "Add transaction" });
    await expect(add.getByLabel("Amount", { exact: true })).toHaveValue("7.95");
    await add.getByLabel("Paid to").fill("E2E shop");
    await page.keyboard.press("Control+Enter");
    await expect(add).toBeHidden();
    const paid = await api<Many>("GET", `bills/${id}/transactions`);
    expect(paid.data).toHaveLength(1);
    payment = paid.data[0].id;
  } finally {
    if (payment) await api("DELETE", `transactions/${payment}`);
    await api("DELETE", `bills/${id}`);
  }
});

test("a savings goal takes and gives money", async ({ page }) => {
  const name = unique("Bike");
  await page.goto("/piggy-banks");
  await page.getByRole("button", { name: "Add goal" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("What are you saving for?").fill(name);
  await sheet.getByLabel("Target").fill("300");
  await sheet.getByRole("button", { name: "Add goal" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const id = page.url().split("/").pop()!;
  const amount = async () =>
    Number(
      (await api<One>("GET", `piggy-banks/${id}`)).data.attributes
        .current_amount,
    );
  try {
    for (const [button, typed, after] of [
      ["Add money", "20", 20],
      ["Take out", "5,50", 14.5],
    ] as const) {
      await page.getByRole("button", { name: button }).click();
      const move = page.getByRole("dialog");
      await move.getByLabel(/amount|how much/i).fill(typed);
      await move.locator('button[type="submit"]').click();
      await expect(move).toBeHidden();
      expect(await amount()).toBe(after);
    }
  } finally {
    await api("DELETE", `piggy-banks/${id}`);
  }
});

test("an account from opening balance to checked statement", async ({
  page,
}) => {
  const name = unique("Account");
  await page.goto("/accounts");
  await page.getByRole("button", { name: "Add account" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name").fill(name);
  await sheet.getByRole("button", { name: "Add account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const id = page.url().split("/").pop()!;
  const spent = await addExpense(unique("Checked"), {
    source_name: undefined,
    source_id: id,
  });
  try {
    await page.goto(`/accounts/${id}/reconcile`);
    await page.getByLabel("Balance on the statement").fill("-9,99");
    const finish = page.getByRole("button", { name: "Mark as checked" });
    await expect(finish).toBeDisabled();
    await page.getByRole("button", { name: "Tick all" }).click();
    await finish.click();
    await expect(page).toHaveURL(new RegExp(`/accounts/${id}$`));
    expect((await expense(spent)).reconciled).toBe(true);
  } finally {
    await api("DELETE", `transactions/${spent}`);
    await api("DELETE", `accounts/${id}`);
  }
});

test("a recurring expense is created and removed", async ({ page }) => {
  const name = unique("Lesson");
  await page.goto("/recurrences");
  await page.getByRole("button", { name: "Add recurring" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name").fill(name);
  await sheet.getByLabel("Amount").fill("25");
  await sheet
    .getByLabel(/paid to|payee|who/i)
    .first()
    .fill("E2E teacher");
  await sheet.locator('button[type="submit"]').click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const id = page.url().split("/").pop()!;
  const { data } = await api<One>("GET", `recurrences/${id}`);
  expect(data.attributes.title).toBe(name);
  expect(String(data.attributes.first_date) > today()).toBe(true);
  await page.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Delete/ })
    .click();
  await expect(page).toHaveURL(/\/recurrences$/);
});
