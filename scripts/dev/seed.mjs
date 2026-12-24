// Fills the disposable dev backend with a realistic, deterministic household.
// Only ever talks to the loopback stack created by stack.mjs.
import { pathToFileURL } from "node:url";
import { API_URL, readState, requireToken, writeState } from "./config.mjs";

let state = 20260101;
function random() {
  state = (state * 1664525 + 1013904223) >>> 0;
  return state / 2 ** 32;
}
const pick = (items) => items[Math.floor(random() * items.length)];
const money = (min, max) => (min + random() * (max - min)).toFixed(2);

const day = 86_400_000;
const iso = (date) => date.toISOString().slice(0, 10);
const now = new Date();
const today = new Date(
  Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
);
const monthStart = (offset) =>
  new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1));
const monthEnd = (offset) => new Date(monthStart(offset + 1) - day);
const inMonth = (offset, date) =>
  new Date(
    Math.min(monthStart(offset).getTime() + (date - 1) * day, monthEnd(offset)),
  );

export async function seed() {
  const token = requireToken();
  const api = async (method, path, body) => {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      throw new Error(
        `${method} ${path} -> ${response.status} ${(await response.text()).slice(0, 600)}\n${JSON.stringify(body)}`,
      );
    }
    return response.status === 204 ? null : (await response.json()).data;
  };
  const create = async (path, body) => (await api("POST", path, body)).id;

  const existing = await api("GET", "/accounts?type=asset&limit=1");
  if (existing.length > 0) {
    console.log("Demo data is already present. Use stack:wipe to start over.");
    writeState({ seededAt: readState().seededAt ?? new Date().toISOString() });
    return;
  }

  console.log("Seeding accounts, budgets, bills and goals");
  await api("POST", "/currencies/EUR/enable");
  await api("POST", "/currencies/USD/enable");
  await api("POST", "/currencies/EUR/primary").catch(() =>
    api("POST", "/currencies/EUR/default"),
  );

  const opening = iso(new Date(monthStart(-13) - day));
  const asset = (name, role, balance, extra = {}) =>
    create("/accounts", {
      name,
      type: "asset",
      account_role: role,
      currency_code: "EUR",
      opening_balance: balance,
      opening_balance_date: opening,
      ...extra,
    });
  const checking = await asset("Everyday checking", "defaultAsset", "2840.55", {
    iban: "NL91ABNA0417164300",
  });
  const savings = await asset("Rainy day savings", "savingAsset", "8200.00");
  const joint = await asset("Joint household", "sharedAsset", "1150.00");
  const cash = await asset("Wallet", "cashWalletAsset", "85.00");
  const card = await asset("Visa credit card", "ccAsset", "0", {
    credit_card_type: "monthlyFull",
    monthly_payment_date: iso(monthStart(0)),
  });
  const travel = await asset("USD travel account", "defaultAsset", "900.00", {
    currency_code: "USD",
  });
  await create("/accounts", {
    name: "Car loan",
    type: "liability",
    liability_type: "loan",
    liability_direction: "debit",
    currency_code: "EUR",
    opening_balance: "9400.00",
    opening_balance_date: opening,
    interest: "3.9",
    interest_period: "yearly",
  });

  const budgets = {};
  for (const [name, limit] of [
    ["Groceries", 520],
    ["Eating out", 180],
    ["Transport", 160],
    ["Home", 1450],
    ["Fun", 140],
    ["Health", 90],
  ]) {
    budgets[name] = await create("/budgets", { name, active: true });
    for (let offset = -12; offset <= 0; offset += 1) {
      await api("POST", `/budgets/${budgets[name]}/limits`, {
        start: iso(monthStart(offset)),
        end: iso(monthEnd(offset)),
        amount: String(limit),
        currency_code: "EUR",
      });
    }
  }

  const bills = {};
  for (const [name, low, high, dueDay, group] of [
    ["Rent", 1180, 1180, 1, "Home"],
    ["Electricity & gas", 70, 140, 8, "Home"],
    ["Fibre internet", 44.95, 44.95, 12, "Home"],
    ["Mobile plan", 18, 18, 15, "Digital"],
    ["Music streaming", 11.99, 11.99, 18, "Digital"],
    ["Gym", 34.5, 34.5, 27, "Lifestyle"],
    ["Video streaming", 15.99, 15.99, 28, "Digital"],
  ]) {
    bills[name] = await create("/bills", {
      name,
      amount_min: String(low),
      amount_max: String(high),
      date: iso(inMonth(-12, dueDay)),
      repeat_freq: "monthly",
      currency_code: "EUR",
      active: true,
      object_group_title: group,
    });
  }

  for (const [name, target, current, months] of [
    ["Summer in Portugal", 2400, 1450, 7],
    ["New laptop", 1600, 1320, 3],
    ["Emergency fund", 6000, 3900, null],
  ]) {
    await create("/piggy-banks", {
      name,
      target_amount: String(target),
      accounts: [{ account_id: savings, current_amount: String(current) }],
      start_date: iso(monthStart(-10)),
      ...(months ? { target_date: iso(monthEnd(months)) } : {}),
      transaction_currency_code: "EUR",
    });
  }

  const queue = [];
  const add = (date, split) => {
    if (date <= today) queue.push([iso(date), split]);
  };
  const spend = (date, source, shop, amount, category, budget, extra = {}) =>
    add(date, {
      type: "withdrawal",
      description: shop,
      source_id: source,
      destination_name: shop,
      amount,
      ...(category ? { category_name: category } : {}),
      ...(budget ? { budget_id: budgets[budget] } : {}),
      ...extra,
    });

  for (let offset = -12; offset <= 0; offset += 1) {
    const at = (date) => inMonth(offset, date);
    add(at(25), {
      type: "deposit",
      description: "Salary",
      source_name: "Northwind Studio",
      destination_id: checking,
      amount: "3480.00",
      category_name: "Salary",
    });
    if (offset % 3 === 0) {
      add(at(10), {
        type: "deposit",
        description: "Freelance invoice",
        source_name: "Lumen Architects",
        destination_id: checking,
        amount: money(420, 980),
        category_name: "Freelance",
      });
    }
    for (const [name, to, amount] of [
      ["Monthly savings", savings, "450.00"],
      ["Household share", joint, "500.00"],
    ]) {
      add(at(26), {
        type: "transfer",
        description: name,
        source_id: checking,
        destination_id: to,
        amount,
        category_name: "Transfers",
      });
    }
    const bill = (name, date, shop, amount, category, budget) =>
      spend(at(date), checking, name, amount, category, budget, {
        destination_name: shop,
        bill_id: bills[name],
      });
    bill("Rent", 1, "Havenstad Housing", "1180.00", "Housing", "Home");
    const winter = [10, 11, 0, 1, 2].includes(monthStart(offset).getUTCMonth());
    bill(
      "Electricity & gas",
      8,
      "Greenwatt Energy",
      winter ? money(112, 138) : money(72, 95),
      "Utilities",
      "Home",
    );
    bill("Fibre internet", 12, "Deltanet", "44.95", "Utilities", "Home");
    bill("Mobile plan", 15, "Kestrel Mobile", "18.00", "Utilities", null);
    bill("Music streaming", 18, "Tonal", "11.99", "Entertainment", "Fun");
    bill("Gym", 27, "Bouldercentrum", "34.50", "Health", "Health");
    bill("Video streaming", 28, "Streamly", "15.99", "Entertainment", "Fun");

    for (let date = 2; date <= 30; date += 3 + Math.floor(random() * 2)) {
      spend(
        at(date),
        pick([checking, joint, joint, card]),
        pick(["Marqt", "Albert Heijn", "Lidl", "Ekoplaza", "Noordermarkt"]),
        money(14, 82),
        "Groceries",
        "Groceries",
      );
    }
    for (let count = 0; count < 5 + Math.floor(random() * 4); count += 1) {
      spend(
        at(1 + Math.floor(random() * 28)),
        pick([card, checking, cash]),
        pick([
          "Juniper Café",
          "Pho Hanoi",
          "Bar Centraal",
          "Bakery Hartog",
          "Trattoria Lucca",
        ]),
        money(4, 46),
        "Eating out",
        "Eating out",
      );
    }
    for (let count = 0; count < 4 + Math.floor(random() * 4); count += 1) {
      const [shop, low, high] = pick([
        ["NS Rail", 5, 28],
        ["GVB Transit", 3, 9],
        ["Shell", 42, 71],
      ]);
      spend(
        at(1 + Math.floor(random() * 28)),
        pick([checking, card]),
        shop,
        money(low, high),
        "Transport",
        "Transport",
      );
    }
    if (random() > 0.35)
      spend(
        at(14),
        card,
        pick(["Pathé Cinema", "Paradiso", "Scheltema Books"]),
        money(12, 48),
        "Entertainment",
        "Fun",
      );
    if (random() > 0.5)
      spend(
        at(20),
        checking,
        "Apotheek Oost",
        money(8, 39),
        "Health",
        "Health",
      );
    if (random() > 0.45)
      spend(
        at(16),
        card,
        pick(["Bol.com", "Uniqlo", "HEMA", "IKEA"]),
        money(18, 165),
        "Shopping",
        null,
      );
    add(at(5), {
      type: "transfer",
      description: "Credit card payment",
      source_id: checking,
      destination_id: card,
      amount: money(160, 290),
    });
    if (random() > 0.4)
      add(at(6), {
        type: "transfer",
        description: "ATM withdrawal",
        source_id: checking,
        destination_id: cash,
        amount: "50.00",
      });
  }

  for (const [back, shop, amount] of [
    [142, "Blue Bottle Coffee", "14.50"],
    [141, "MTA New York", "34.00"],
    [140, "The Strand", "41.20"],
    [139, "Katz's Delicatessen", "56.80"],
  ]) {
    spend(new Date(today - back * day), travel, shop, amount, "Travel", null, {
      currency_code: "USD",
      tags: ["new-york"],
    });
  }
  // Imported noise that still needs a category: the everyday triage case.
  for (const [back, shop, amount] of [
    [1, "PAYPAL *ETSY 402-935", "23.40"],
    [2, "SumUp *De Pijp Flowers", "17.50"],
    [4, "CCV*KIOSK STATION ZUID", "6.85"],
    [6, "Tikkie J. de Vries", "31.00"],
    [9, "ADYEN*THUISBEZORGD", "28.90"],
  ]) {
    spend(new Date(today - back * day), checking, shop, amount, null, null);
  }

  queue.sort(([left], [right]) => left.localeCompare(right));
  console.log(`Seeding ${queue.length} transactions`);
  let done = 0;
  for (const [date, split] of queue) {
    await api("POST", "/transactions", {
      apply_rules: false,
      fire_webhooks: false,
      transactions: [{ date, currency_code: "EUR", ...split }],
    });
    done += 1;
    if (done % 50 === 0) process.stdout.write(`  ${done}/${queue.length}\r`);
  }
  const receipt = {
    type: "withdrawal",
    date: iso(new Date(today - 3 * day)),
    source_id: joint,
    destination_name: "Albert Heijn",
    currency_code: "EUR",
  };
  await api("POST", "/transactions", {
    group_title: "Weekend shop",
    transactions: [
      {
        ...receipt,
        description: "Food",
        amount: "61.35",
        category_name: "Groceries",
        budget_id: budgets.Groceries,
      },
      {
        ...receipt,
        description: "Birthday present",
        amount: "24.95",
        category_name: "Gifts",
      },
    ],
  });

  console.log("Seeding a rule and a recurring transaction");
  const ruleGroup = await create("/rule-groups", {
    title: "Tidy up imports",
    active: true,
  });
  await create("/rules", {
    title: "Transit is transport",
    rule_group_id: ruleGroup,
    trigger: "store-journal",
    active: true,
    strict: true,
    triggers: [{ type: "description_contains", value: "NS Rail" }],
    actions: [{ type: "set_category", value: "Transport" }],
  });
  await create("/recurrences", {
    type: "transfer",
    title: "Top up travel savings",
    first_date: iso(monthStart(1)),
    repeat_until: null,
    active: true,
    apply_rules: true,
    repetitions: [{ type: "monthly", moment: "1", skip: 0, weekend: 1 }],
    transactions: [
      {
        description: "Travel savings",
        amount: "75.00",
        currency_code: "EUR",
        source_id: checking,
        destination_id: savings,
      },
    ],
  });
  writeState({ seededAt: new Date().toISOString(), transactions: done + 1 });
  console.log(`Done: ${done + 1} transactions over 13 months.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await seed();
