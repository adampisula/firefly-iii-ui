"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ActionButton, EntityForm } from "@/components/kit/form";
import { ConfirmButton } from "@/components/kit/sheet";
import { toast } from "@/components/kit/toast";
import {
  deleteUserAction,
  saveConfigAction,
  saveUserAction,
} from "@/features/administration-users/actions";
import type { UserRecord } from "@/features/administration-users/service";
import { saveAdministrationAction } from "@/features/administrations/actions";
import type { AdministrationRecord } from "@/features/administrations/service";
import {
  deleteAttachmentAction,
  updateAttachmentAction,
} from "@/features/attachments/actions";
import {
  currencyToggleAction,
  deleteCurrencyAction,
  deleteRateAction,
  saveCurrencyAction,
  saveRateAction,
} from "@/features/currencies/actions";
import type {
  CurrencyRecord,
  ExchangeRateRecord,
} from "@/features/currencies/service";
import {
  destroyDataAction,
  purgeDataAction,
} from "@/features/maintenance/actions";
import { DATA_KINDS } from "@/features/maintenance/kinds";
import { saveOverviewAccountsAction } from "@/features/preferences/actions";
import {
  deleteLinkTypeAction,
  saveLinkTypeAction,
} from "@/features/transaction-actions/actions";
import type { LinkType } from "@/features/transaction-actions/service";
import {
  createWebhookAction,
  deleteWebhookAction,
  submitWebhookAction,
} from "@/features/webhooks/actions";

type Option = { value: string; label: string };

/* Currencies */

export function CurrencyForm({ currency }: { currency?: CurrencyRecord }) {
  return (
    <EntityForm
      action={saveCurrencyAction}
      hidden={currency ? { original_code: currency.code } : undefined}
      fields={[
        {
          name: "name",
          label: "Name",
          value: currency?.name,
          required: true,
          placeholder: "Icelandic króna",
        },
        {
          name: "code",
          label: "Code",
          value: currency?.code,
          required: true,
          placeholder: "ISK",
        },
        {
          name: "symbol",
          label: "Symbol",
          value: currency?.symbol,
          required: true,
          placeholder: "kr",
        },
        {
          name: "decimal_places",
          label: "Decimals",
          kind: "whole",
          value: currency?.decimalPlaces ?? 2,
          required: true,
        },
      ]}
      submit={currency ? "Save changes" : "Add currency"}
    />
  );
}

export function CurrencySwitch({
  code,
  change,
  label,
}: {
  code: string;
  change: "primary" | "enable" | "disable";
  label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="k-btn k-btn--sm"
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const form = new FormData();
          form.set("code", code);
          form.set("action", change);
          const result = await currencyToggleAction(
            { ok: false, message: "", errors: {} },
            form,
          );
          toast(result.message, { tone: result.ok ? "good" : "bad" });
          router.refresh();
        })
      }
    >
      {label}
      <span className="k-sr"> {code}</span>
    </button>
  );
}

export function DeleteCurrency({ code }: { code: string }) {
  return (
    <ActionButton
      action={deleteCurrencyAction}
      fields={{ code }}
      label="Delete"
      title={`Delete ${code}?`}
      confirmLabel="Delete currency"
      className="k-btn k-btn--ghost k-btn--sm"
    >
      <p>Only works for a currency that nothing uses.</p>
    </ActionButton>
  );
}

export function RateForm({
  currencies,
  today,
}: {
  currencies: readonly Option[];
  today: string;
}) {
  return (
    <EntityForm
      action={saveRateAction}
      fields={[
        { name: "from", label: "1", kind: "select", options: currencies },
        { name: "rate", label: "equals", kind: "amount", required: true },
        {
          name: "to",
          label: "in",
          kind: "select",
          options: currencies,
          value: currencies[1]?.value,
        },
        { name: "date", label: "From", kind: "date", value: today },
      ]}
      submit="Save rate"
    />
  );
}

export function DeleteRate({ rate }: { rate: ExchangeRateRecord }) {
  return (
    <ActionButton
      action={deleteRateAction}
      fields={{
        from: rate.from,
        to: rate.to,
        date: (rate.date ?? "").slice(0, 10),
      }}
      label="Delete"
      title={`Delete this ${rate.from} to ${rate.to} rate?`}
      className="k-btn k-btn--ghost k-btn--sm"
    >
      <p>Amounts converted with it are worked out again.</p>
    </ActionButton>
  );
}

/* Overview accounts */

export function OverviewAccounts({
  accounts,
  chosen,
}: {
  accounts: readonly { id: string; name: string }[];
  chosen: readonly string[];
}) {
  const router = useRouter();
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set(chosen));
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="k-form"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const form = new FormData();
          for (const id of ids) form.append("accounts", id);
          const result = await saveOverviewAccountsAction(
            { ok: false, message: "", errors: {} },
            form,
          );
          toast(result.message, { tone: result.ok ? "good" : "bad" });
          router.refresh();
        });
      }}
    >
      <div>
        {accounts.map((account) => (
          <div key={account.id}>
            <label className="k-check">
              <input
                type="checkbox"
                checked={ids.has(account.id)}
                onChange={() => {
                  const next = new Set(ids);
                  if (!next.delete(account.id)) next.add(account.id);
                  setIds(next);
                }}
              />
              {account.name}
            </label>
          </div>
        ))}
      </div>
      <div className="k-actions">
        <button
          className="k-btn k-btn--primary"
          type="submit"
          disabled={pending || ids.size === 0}
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

/* Administration and users */

export function AdministrationForm({
  administration,
  currencies,
}: {
  administration: AdministrationRecord;
  currencies: readonly Option[];
}) {
  return (
    <EntityForm
      action={saveAdministrationAction}
      hidden={{ id: administration.id }}
      fields={[
        {
          name: "title",
          label: "Name",
          value: administration.title,
          required: true,
        },
        {
          name: "primary_currency_code",
          label: "Main currency",
          kind: "select",
          options: currencies,
          value: administration.primaryCurrencyCode,
          hint: "Totals such as net worth are shown in it.",
        },
      ]}
      submit="Save changes"
    />
  );
}

export function UserForm({ user }: { user?: UserRecord }) {
  return (
    <EntityForm
      action={saveUserAction}
      hidden={user ? { id: user.id } : undefined}
      fields={[
        {
          name: "email",
          label: "Email address",
          value: user?.email,
          required: true,
          wide: true,
        },
        {
          name: "role",
          label: "Role",
          kind: "select",
          options: [
            { value: "", label: "User" },
            { value: "owner", label: "Owner" },
            { value: "demo", label: "Demo" },
          ],
          value: user?.role ?? "",
        },
        {
          name: "blocked",
          label: "Cannot sign in",
          kind: "check",
          value: user?.blocked ?? false,
        },
      ]}
      submit={user ? "Save changes" : "Add user"}
    />
  );
}

export function DeleteUser({ user }: { user: UserRecord }) {
  return (
    <ActionButton
      action={deleteUserAction}
      fields={{ id: user.id }}
      label="Delete"
      title={`Delete ${user.email}?`}
      confirmLabel="Delete user"
      className="k-btn k-btn--ghost k-btn--sm"
    >
      <p>
        All their accounts and transactions are deleted too. This cannot be
        undone.
      </p>
    </ActionButton>
  );
}

export function ConfigForm({
  name,
  value,
  label,
}: {
  name: string;
  value: string;
  label: string;
}) {
  const yesNo = value === "true" || value === "false";
  return (
    <EntityForm
      action={saveConfigAction}
      hidden={{ key: name }}
      fields={[
        yesNo
          ? {
              name: "value",
              label,
              kind: "select",
              options: [
                { value: "true", label: "Yes" },
                { value: "false", label: "No" },
              ],
              value,
              wide: true,
            }
          : { name: "value", label, value, wide: true },
      ]}
      submit="Save"
    />
  );
}

/* Links between transactions */

export function LinkTypeForm({ linkType }: { linkType?: LinkType }) {
  return (
    <EntityForm
      action={saveLinkTypeAction}
      hidden={linkType ? { id: linkType.id } : undefined}
      fields={[
        {
          name: "name",
          label: "Name",
          value: linkType?.name,
          required: true,
          placeholder: "Refund",
          wide: true,
        },
        {
          name: "outward",
          label: "First transaction…",
          value: linkType?.outward,
          required: true,
          placeholder: "refunds",
        },
        {
          name: "inward",
          label: "Second transaction…",
          value: linkType?.inward,
          required: true,
          placeholder: "is refunded by",
        },
      ]}
      submit={linkType ? "Save changes" : "Add link type"}
    />
  );
}

export function DeleteLinkType({ linkType }: { linkType: LinkType }) {
  return (
    <ActionButton
      action={deleteLinkTypeAction}
      fields={{ id: linkType.id }}
      label="Delete"
      title={`Delete ${linkType.name}?`}
      className="k-btn k-btn--ghost k-btn--sm"
    >
      <p>Transactions linked this way stay, the links go.</p>
    </ActionButton>
  );
}

/* Files */

export function AttachmentForm({
  file,
}: {
  file: { id: string; title: string; notes: string | null };
}) {
  return (
    <EntityForm
      action={updateAttachmentAction}
      hidden={{ id: file.id }}
      fields={[
        {
          name: "title",
          label: "Name",
          value: file.title,
          required: true,
          wide: true,
        },
        { name: "notes", label: "Notes", kind: "notes", value: file.notes },
      ]}
      submit="Save changes"
    />
  );
}

export function DeleteAttachment({ id, title }: { id: string; title: string }) {
  return (
    <ActionButton
      action={deleteAttachmentAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${title}?`}
      confirmLabel="Delete file"
      className="k-btn k-btn--ghost k-btn--sm"
    >
      <p>The file is removed from Firefly. This cannot be undone.</p>
    </ActionButton>
  );
}

/* Deleting data */

const confirmation = (word: string) => ({
  name: "confirm",
  label: `Type ${word} to go on`,
  required: true,
  placeholder: word,
  wide: true,
});

export function DestroyForm() {
  return (
    <EntityForm
      action={destroyDataAction}
      fields={[
        {
          name: "objects",
          label: "Delete all",
          kind: "select",
          options: DATA_KINDS,
        },
        confirmation("DELETE"),
      ]}
      submit="Delete"
    />
  );
}

export function PurgeForm() {
  return (
    <EntityForm
      action={purgeDataAction}
      fields={[confirmation("PURGE")]}
      submit="Remove for good"
    />
  );
}

/* Webhooks */

export function WebhookForm() {
  return (
    <EntityForm
      action={createWebhookAction}
      hidden={{ delivery: "JSON" }}
      fields={[
        {
          name: "title",
          label: "Name",
          required: true,
          placeholder: "Home automation",
          wide: true,
        },
        {
          name: "url",
          label: "Send to",
          required: true,
          placeholder: "https://example.com/hook",
          wide: true,
        },
        {
          name: "trigger",
          label: "When",
          kind: "select",
          options: [
            { value: "STORE_TRANSACTION", label: "A transaction is added" },
            { value: "UPDATE_TRANSACTION", label: "A transaction is changed" },
            { value: "DESTROY_TRANSACTION", label: "A transaction is deleted" },
            { value: "STORE_BUDGET", label: "A budget is added" },
            { value: "UPDATE_BUDGET", label: "A budget is changed" },
            { value: "STORE_UPDATE_BUDGET_LIMIT", label: "A limit is set" },
            { value: "ANY", label: "Anything happens" },
          ],
        },
        {
          name: "response",
          label: "Contents",
          kind: "select",
          options: [
            { value: "RELEVANT", label: "What changed" },
            { value: "TRANSACTIONS", label: "The transaction" },
            { value: "ACCOUNTS", label: "The accounts involved" },
            { value: "BUDGET", label: "The budget" },
            { value: "NONE", label: "Nothing, only the event" },
          ],
        },
      ]}
      submit="Add webhook"
    />
  );
}

export function DeleteWebhook({ id, title }: { id: string; title: string }) {
  return (
    <ActionButton
      action={deleteWebhookAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${title}?`}
      confirmLabel="Delete webhook"
    >
      <p>Nothing is sent to this address any more.</p>
    </ActionButton>
  );
}

export function SendWebhook({ id }: { id: string }) {
  return (
    <ActionButton
      action={submitWebhookAction}
      fields={{ id }}
      label="Send waiting messages"
      title="Send now?"
      confirmLabel="Send"
      icon="send"
      className="k-btn"
    >
      <p>Messages that were not delivered yet are sent to the address.</p>
    </ActionButton>
  );
}

/* Connection */

export function Disconnect() {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Disconnect"
      title="Disconnect from Firefly III?"
      confirmLabel="Disconnect"
      icon="logout"
      className="k-btn"
      onConfirm={async () => {
        await fetch("/api/auth/session", { method: "DELETE" });
        router.push("/connect");
        router.refresh();
      }}
    >
      <p>
        You need an access token to connect again. The token itself stays valid
        until you revoke it in Firefly III.
      </p>
    </ConfirmButton>
  );
}
