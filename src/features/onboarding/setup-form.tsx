"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DEFAULT_ACCOUNT_CHOICES, type CurrencyOption } from "./service";

const LABELS = {
  defaultAsset: "The account you pay from",
  savingAsset: "Savings account",
  cashWalletAsset: "Cash",
} as const;

export function SetupForm({
  currencies,
}: {
  currencies: readonly CurrencyOption[];
}) {
  const router = useRouter();
  const preferred =
    currencies.find((currency) => currency.code === "EUR") ?? currencies[0];
  const [currencyCode, setCurrencyCode] = useState(preferred?.code ?? "");
  const [names, setNames] = useState<string[]>(
    DEFAULT_ACCOUNT_CHOICES.map((choice) => choice.name),
  );
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setWorking(true);
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currencyCode,
          accounts: DEFAULT_ACCOUNT_CHOICES.map((choice, index) => ({
            role: choice.role,
            name: names[index],
          })),
        }),
      });
      if (response.ok) {
        router.push("/");
        router.refresh();
        return;
      }
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "The accounts could not be created.");
    } catch {
      setError(
        "The server could not be reached. Try again: accounts that already exist are not added twice.",
      );
    }
    setWorking(false);
  }

  return (
    <form className="k-form" onSubmit={submit}>
      <div className="k-field">
        <label htmlFor="setup-currency">Main currency</label>
        <select
          className="k-input"
          id="setup-currency"
          value={currencyCode}
          onChange={(event) => setCurrencyCode(event.target.value)}
        >
          {currencies.map((currency) => (
            <option key={currency.code} value={currency.code}>
              {currency.name} ({currency.code})
            </option>
          ))}
        </select>
      </div>
      {DEFAULT_ACCOUNT_CHOICES.map((choice, index) => (
        <div className="k-field" key={choice.role}>
          <label htmlFor={`setup-${choice.role}`}>{LABELS[choice.role]}</label>
          <input
            className="k-input"
            id={`setup-${choice.role}`}
            value={names[index]}
            required
            onChange={(event) =>
              setNames(
                names.map((name, position) =>
                  position === index ? event.target.value : name,
                ),
              )
            }
          />
        </div>
      ))}
      <p className="k-hint">
        They start at zero. Open an account afterwards to enter what is on it
        now.
      </p>
      {error ? (
        <p className="k-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="k-actions">
        <button
          className="k-btn k-btn--primary"
          type="submit"
          disabled={working}
        >
          {working ? "Creating…" : "Create accounts"}
        </button>
      </div>
    </form>
  );
}
