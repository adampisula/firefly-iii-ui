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
} from "./app.ts";

const find = (text: string) =>
  api<Many>(
    "GET",
    `search/transactions?query=${encodeURIComponent(`description_is:"${text}"`)}`,
  );

test("add an expense with the keyboard, then undo it", async ({ page }) => {
  const payee = unique("Bakery");
  await page.goto("/");
  await page.keyboard.press("n");
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await expect(sheet.getByLabel("Amount")).toBeFocused();
  await sheet.getByLabel("Amount").fill("3,50+1");
  await sheet.getByLabel("Paid to").fill(payee);
  await sheet.getByLabel("Paid to").press("Tab");
  await sheet.getByLabel("Category").fill("Eating");
  await sheet.getByLabel("Category").press("Enter");
  await expect(sheet.getByLabel("Category")).toHaveValue("Eating out");
  await page.keyboard.press("Control+Enter");
  await expect(sheet).toBeHidden();
  await expect(
    page.getByRole("link", { name: payee, exact: true }).first(),
  ).toBeVisible();
  const [group] = (await find(payee)).data;
  expect(Number(group.attributes.transactions![0].amount)).toBe(4.5);
  expect(group.attributes.transactions![0].category_name).toBe("Eating out");

  await page.getByRole("button", { name: "Undo" }).click();
  await saved(page, "Transaction removed");
  expect((await find(payee)).data).toHaveLength(0);
});

test("missing fields are pointed out and nothing is saved", async ({
  page,
}) => {
  await page.goto("/transactions");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet.getByText("Enter an amount above zero.")).toBeVisible();
  await expect(sheet.getByLabel("Amount")).toBeFocused();
  await expect(sheet.getByText("Say who or what you paid.")).toBeVisible();
});

test("a file can be attached, downloaded and removed", async ({ page }) => {
  const id = await addExpense(unique("Receipt"));
  try {
    // The field only does something once the page's script is running.
    await page.goto(`/transactions/${id}`, { waitUntil: "networkidle" });
    await page.getByLabel("File to attach").setInputFiles({
      name: "e2e-receipt.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("one coffee"),
    });
    const file = page.getByRole("link", { name: "e2e-receipt.txt" });
    await expect(file).toBeVisible();
    const download = await page.request.get(
      (await file.getAttribute("href")) ?? "",
    );
    expect(await download.text()).toBe("one coffee");
  } finally {
    await api("DELETE", `transactions/${id}`);
  }
});

test("search also finds the payee", async ({ page }) => {
  const title = unique("Present");
  const id = await addExpense(title, { destination_name: "E2E Toy Palace" });
  try {
    await page.goto("/transactions?q=toy+palace");
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toHaveCount(1);
  } finally {
    await api("DELETE", `transactions/${id}`);
  }
});

test("categorise straight from the list and undo", async ({ page }) => {
  const title = unique("Kiosk");
  const id = await addExpense(title);
  try {
    await page.goto(`/transactions?q=${encodeURIComponent(title)}`);
    await page
      .getByRole("button", { name: `Add category to ${title}` })
      .click();
    const picker = page.getByRole("combobox", {
      name: `Category for ${title}`,
    });
    await expect(picker).toBeFocused();
    await picker.fill("Groc");
    await picker.press("Enter");
    await saved(page, /is now in Groceries/);
    expect((await expense(id)).category_name).toBe("Groceries");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(async () => (await expense(id)).category_name).toBeNull();

    // Clicking a suggestion must win from the field losing focus.
    await page
      .getByRole("button", { name: `Add category to ${title}` })
      .click();
    await page
      .getByRole("listbox", { name: "Suggestions" })
      .getByRole("option", { name: "Transport" })
      .click();
    await saved(page, /is now in Transport/);
  } finally {
    await api("DELETE", `transactions/${id}`);
  }
});

test("change several at once and undo", async ({ page }) => {
  const name = unique("Market");
  const ids = [
    await addExpense(`${name} one`),
    await addExpense(`${name} two`, { category_name: "Gifts" }),
  ];
  try {
    await page.goto(`/transactions?q=${encodeURIComponent(name)}`);
    await page.getByRole("checkbox", { name: `Select ${name} one` }).check();
    const bar = page.getByRole("region", { name: "Selected transactions" });
    await bar.getByRole("button", { name: "Select all 2" }).click();
    await bar.getByRole("combobox", { name: "Set category" }).fill("Trav");
    await page
      .getByRole("listbox", { name: "Suggestions" })
      .getByRole("option", { name: "Travel" })
      .click();
    await saved(page, "2 moved to Travel");
    for (const id of ids)
      expect((await expense(id)).category_name).toBe("Travel");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect
      .poll(async () => (await expense(ids[1])).category_name)
      .toBe("Gifts");
    await expect
      .poll(async () => (await expense(ids[0])).category_name)
      .toBeNull();
  } finally {
    for (const id of ids) await api("DELETE", `transactions/${id}`);
  }
});

test("editing a split keeps both parts", async ({ page }) => {
  const title = unique("Split");
  const part = (description: string, amount: string) => ({
    type: "withdrawal",
    date: today(),
    amount,
    description,
    source_name: "Everyday checking",
    destination_name: "E2E shop",
    notes: `note ${description}`,
  });
  const created = await api<{ data: { id: string } }>("POST", "transactions", {
    group_title: title,
    transactions: [part("first", "5"), part("second", "7.25")],
  });
  const id = created.data.id;
  try {
    await page.goto(`/transactions/${id}/edit`);
    await page.getByRole("textbox", { name: "Amount" }).first().fill("6");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(new RegExp(`/transactions/${id}$`));
    const { data } = await api<{
      data: { attributes: { transactions: Record<string, string>[] } };
    }>("GET", `transactions/${id}`);
    const rows = data.attributes.transactions
      .map((row) => [row.description, Number(row.amount), row.notes])
      .sort();
    expect(rows).toEqual([
      ["first", 6, "note first"],
      ["second", 7.25, "note second"],
    ]);
  } finally {
    await api("DELETE", `transactions/${id}`);
  }
});

test("a rule can start from a transaction", async ({ page }) => {
  const title = unique("Fuel");
  const id = await addExpense(title, { category_name: "Transport" });
  let rule = "";
  try {
    await page.goto(`/transactions/${id}`);
    await page.getByRole("link", { name: /^Always use Transport/ }).click();
    await page.getByLabel("Name").fill(title);
    await page.getByRole("button", { name: "Add rule" }).click();
    await saved(page, /added|saved/i);
    const rules = await api<Many>("GET", "rules?limit=100");
    const made = rules.data.find((item) => item.attributes.title === title);
    rule = made!.id;
    expect(JSON.stringify(made!.attributes.actions)).toContain("Transport");
    expect(JSON.stringify(made!.attributes.triggers)).toContain("E2E shop");
  } finally {
    if (rule) await api("DELETE", `rules/${rule}`);
    await api("DELETE", `transactions/${id}`);
  }
});
