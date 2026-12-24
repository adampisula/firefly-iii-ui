"use client";

import { useState } from "react";
import type { AssistantSettingsView } from "./types";
import { REASONING_EFFORTS } from "@/lib/assistant/config";
import { Icon } from "@/components/ui/icon";
import { ConfirmButton } from "@/components/kit/sheet";
import { toast } from "@/components/kit/toast";

interface ModelOption {
  id: string;
  name: string;
  supportsTools: boolean;
  supportsReasoning: boolean;
}

export function AssistantSettingsForm({
  initial,
}: {
  initial: AssistantSettingsView;
}) {
  const [settings, setSettings] = useState(initial);
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<ModelOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const update = <Key extends keyof AssistantSettingsView>(
    key: Key,
    value: AssistantSettingsView[Key],
  ) => setSettings((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/assistant/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: settings.provider,
          baseUrl: settings.baseUrl,
          model: settings.model,
          reasoningEffort: settings.reasoningEffort,
          temperature: settings.temperature,
          maxOutputTokens: settings.maxOutputTokens,
          writeToolsEnabled: settings.writeToolsEnabled,
          riskyWritesEnabled: settings.riskyWritesEnabled,
          historyRetentionDays: settings.historyRetentionDays,
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        }),
      });
      const payload = (await response.json()) as {
        settings?: AssistantSettingsView;
        error?: string;
      };
      if (!response.ok)
        throw new Error(payload.error ?? "Settings were not saved.");
      if (payload.settings) setSettings(payload.settings);
      setApiKey("");
      toast("Saved");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Settings were not saved.",
      );
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/assistant/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: settings.baseUrl,
          model: settings.model,
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        }),
      });
      const payload = (await response.json()) as {
        models?: ModelOption[];
        message?: string;
        error?: string;
      };
      if (!response.ok)
        throw new Error(payload.error ?? "Connection test failed.");
      setModels(payload.models ?? []);
      toast(payload.message ?? "The connection works");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Connection test failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/assistant/settings", {
        method: "DELETE",
      });
      if (!response.ok)
        throw new Error("Provider configuration was not removed.");
      setSettings({ ...initial, configured: false, apiKeyHint: null });
      setApiKey("");
      toast("API key removed");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not remove configuration.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="k-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="k-grid k-grid--even">
        <div className="k-field">
          <label htmlFor="assistant-api-key">
            API key{" "}
            {settings.configured ? `(saved ${settings.apiKeyHint})` : ""}
          </label>
          <input
            className="k-input"
            id="assistant-api-key"
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={
              settings.configured
                ? "Leave blank to keep the saved key"
                : "Enter API key"
            }
          />
        </div>
        <div className="k-field">
          <label htmlFor="assistant-model">Model</label>
          <input
            className="k-input"
            id="assistant-model"
            value={settings.model}
            onChange={(event) => update("model", event.target.value)}
            list="assistant-model-options"
            required
          />
          <datalist id="assistant-model-options">
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name}
              </option>
            ))}
          </datalist>
        </div>
      </div>
      <label className="k-check">
        <input
          type="checkbox"
          checked={settings.writeToolsEnabled}
          onChange={(event) =>
            update("writeToolsEnabled", event.target.checked)
          }
        />
        <span>Let it make changes. It asks you before each one.</span>
      </label>
      <label className="k-check">
        <input
          type="checkbox"
          checked={settings.riskyWritesEnabled}
          onChange={(event) =>
            update("riskyWritesEnabled", event.target.checked)
          }
          disabled={!settings.writeToolsEnabled}
        />
        <span>Also let it rewrite and delete transactions</span>
      </label>

      <details className="k-details">
        <summary>
          More options
          <Icon name="down" size={16} />
        </summary>
        <div className="k-grid k-grid--even">
          <div className="k-field">
            <label htmlFor="assistant-base-url">Provider address</label>
            <input
              className="k-input"
              id="assistant-base-url"
              value={settings.baseUrl}
              onChange={(event) => update("baseUrl", event.target.value)}
              placeholder="https://openrouter.ai/api/v1"
              required
            />
          </div>
          <div className="k-field">
            <label htmlFor="assistant-reasoning">How hard it thinks</label>
            <select
              className="k-input"
              id="assistant-reasoning"
              value={settings.reasoningEffort}
              onChange={(event) =>
                update(
                  "reasoningEffort",
                  event.target
                    .value as AssistantSettingsView["reasoningEffort"],
                )
              }
            >
              {REASONING_EFFORTS.map((effort) => (
                <option key={effort} value={effort}>
                  {effort}
                </option>
              ))}
            </select>
          </div>
          <div className="k-field">
            <label htmlFor="assistant-temperature">Temperature</label>
            <input
              className="k-input"
              id="assistant-temperature"
              type="number"
              min={0}
              max={2}
              step={0.1}
              value={settings.temperature}
              onChange={(event) =>
                update("temperature", Number(event.target.value))
              }
            />
          </div>
          <div className="k-field">
            <label htmlFor="assistant-max-tokens">
              Longest answer (tokens)
            </label>
            <input
              className="k-input"
              id="assistant-max-tokens"
              type="number"
              min={256}
              max={8192}
              step={128}
              value={settings.maxOutputTokens}
              onChange={(event) =>
                update("maxOutputTokens", Number(event.target.value))
              }
            />
          </div>
          <div className="k-field">
            <label htmlFor="assistant-retention">Keep chats for (days)</label>
            <input
              className="k-input"
              id="assistant-retention"
              type="number"
              min={1}
              max={365}
              value={settings.historyRetentionDays}
              onChange={(event) =>
                update("historyRetentionDays", Number(event.target.value))
              }
            />
          </div>
        </div>
      </details>
      {error ? (
        <p className="k-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="k-actions">
        <button className="k-btn k-btn--primary" type="submit" disabled={busy}>
          Save
        </button>
        <button
          className="k-btn"
          type="button"
          disabled={busy}
          onClick={() => void test()}
        >
          Test connection
        </button>
        {settings.configured ? (
          <ConfirmButton
            label="Forget key"
            title="Forget the saved API key?"
            confirmLabel="Forget"
            onConfirm={remove}
          >
            <p>The assistant stops working until you add a key again.</p>
          </ConfirmButton>
        ) : null}
      </div>
    </form>
  );
}
