"use client";

import { useId, useRef, useState } from "react";
import {
  ACCENT_PRESETS,
  DEFAULT_APPEARANCE,
  isHexColor,
  type AppearanceSettings,
  type AccentPresetId,
  validateAccent,
} from "@/lib/appearance";
import {
  getAppearanceSyncError,
  removeBackground,
  saveAppearance,
  uploadBackground,
} from "@/lib/appearance-store";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/kit/toast";

const MAX_DIMENSION = 2560;

async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (typeof createImageBitmap !== "function")
    throw new Error(
      "This browser cannot prepare the image. Use a JPEG or PNG.",
    );
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
  );
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare the image.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("The image could not be compressed.");
  return new File([blob], "background.jpg", { type: "image/jpeg" });
}

export function AppearanceControls({
  settings,
  onChange,
}: {
  settings: AppearanceSettings;
  onChange: (settings: AppearanceSettings) => void;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [custom, setCustom] = useState(
    settings.accent.mode === "custom" ? settings.accent.value : "",
  );
  const [customError, setCustomError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const applyCustom = () => {
    const value = custom.trim().toLowerCase();
    if (!isHexColor(value)) {
      setCustomError("Enter a six-digit hex color, for example #1e40af.");
      return;
    }
    const validation = validateAccent({ mode: "custom", value });
    if (validation) {
      setCustomError(validation);
      return;
    }
    setCustomError(null);
    onChange({ ...settings, accent: { mode: "custom", value } });
  };

  const choosePreset = (preset: AccentPresetId) => {
    setCustomError(null);
    onChange({ ...settings, accent: { mode: "preset", value: preset } });
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setWorking(true);
    try {
      const prepared = await compressImage(file);
      const error = await uploadBackground(prepared);
      toast(error ?? "Background saved", { tone: error ? "bad" : "good" });
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "The image was not saved.",
        { tone: "bad" },
      );
    } finally {
      setWorking(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = async () => {
    setWorking(true);
    const error = await removeBackground();
    toast(error ?? "Background removed", { tone: error ? "bad" : "good" });
    setWorking(false);
  };

  const resetAll = async () => {
    setWorking(true);
    await removeBackground();
    const error = await saveAppearance(DEFAULT_APPEARANCE);
    setCustom("");
    setCustomError(null);
    toast(error ?? "Appearance reset", { tone: error ? "bad" : "good" });
    setWorking(false);
  };

  const syncError = getAppearanceSyncError();

  return (
    <div className="k-form">
      <div className="k-field">
        <span className="k-label" id={`${id}-theme`}>
          Theme
        </span>
        <div className="k-seg" role="group" aria-labelledby={`${id}-theme`}>
          {(
            [
              ["system", "Match device"],
              ["light", "Light"],
              ["dark", "Dark"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={settings.theme === value}
              onClick={() => onChange({ ...settings, theme: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="k-field">
        <span className="k-label" id={`${id}-accent`}>
          Color
        </span>
        <div
          className="k-swatches"
          role="group"
          aria-labelledby={`${id}-accent`}
        >
          <button
            type="button"
            aria-pressed={settings.accent.mode === "default"}
            onClick={() =>
              onChange({ ...settings, accent: { mode: "default" } })
            }
          >
            <i style={{ background: "#2f9e68" }} aria-hidden="true" />
            Default
          </button>
          {ACCENT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={
                settings.accent.mode === "preset" &&
                settings.accent.value === preset.id
              }
              onClick={() => choosePreset(preset.id as AccentPresetId)}
            >
              <i style={{ background: preset.light }} aria-hidden="true" />
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="k-field">
        <span className="k-label">Background</span>
        <div className="k-actions">
          <input
            ref={inputRef}
            className="k-sr"
            type="file"
            tabIndex={-1}
            aria-label="Background image"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => void upload(event.target.files?.[0])}
          />
          <button
            className="k-btn"
            type="button"
            disabled={working}
            onClick={() => inputRef.current?.click()}
          >
            {settings.background.hasImage ? "Change image" : "Use an image"}
          </button>
          {settings.background.hasImage ? (
            <button
              className="k-btn k-btn--ghost"
              type="button"
              disabled={working}
              onClick={() => void remove()}
            >
              Remove image
            </button>
          ) : null}
        </div>
      </div>

      <details className="k-details">
        <summary>
          More options
          <Icon name="down" size={16} />
        </summary>
        <div className="k-form">
          <div className="k-field">
            <label htmlFor={`${id}-custom`}>Your own color</label>
            <div className="k-actions">
              <input
                className="k-input"
                id={`${id}-custom`}
                style={{ maxWidth: 160 }}
                value={custom}
                placeholder="#1e40af"
                spellCheck={false}
                aria-invalid={customError ? true : undefined}
                aria-describedby={
                  customError ? `${id}-custom-error` : undefined
                }
                onChange={(event) => {
                  setCustom(event.target.value);
                  setCustomError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  applyCustom();
                }}
              />
              <button className="k-btn" type="button" onClick={applyCustom}>
                Use color
              </button>
            </div>
            {customError ? (
              <p className="k-error" id={`${id}-custom-error`} role="alert">
                {customError}
              </p>
            ) : null}
          </div>
          <div className="k-field">
            <label htmlFor={`${id}-opacity`}>
              Window opacity: {Math.round(settings.surfaceOpacity * 100)}%
            </label>
            <input
              className="k-range"
              id={`${id}-opacity`}
              type="range"
              min={0.5}
              max={1}
              step={0.02}
              value={settings.surfaceOpacity}
              onChange={(event) =>
                onChange({
                  ...settings,
                  surfaceOpacity: Number(event.target.value),
                })
              }
            />
          </div>
          <div className="k-field">
            <label htmlFor={`${id}-frost`}>
              Background blur: {Math.round(settings.frost * 100)}%
            </label>
            <input
              className="k-range"
              id={`${id}-frost`}
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.frost}
              onChange={(event) =>
                onChange({ ...settings, frost: Number(event.target.value) })
              }
            />
          </div>
          <label className="k-check">
            <input
              type="checkbox"
              checked={settings.frostMain}
              onChange={(event) =>
                onChange({ ...settings, frostMain: event.target.checked })
              }
            />
            Blur behind the main window too
          </label>
          <label className="k-check">
            <input
              type="checkbox"
              checked={settings.reducedTransparency}
              onChange={(event) =>
                onChange({
                  ...settings,
                  reducedTransparency: event.target.checked,
                })
              }
            />
            No transparency at all
          </label>
          <div>
            <button
              className="k-btn"
              type="button"
              disabled={working}
              onClick={() => void resetAll()}
            >
              Back to the default look
            </button>
          </div>
        </div>
      </details>
      {syncError ? (
        <p className="k-error" role="alert">
          {syncError}
        </p>
      ) : null}
    </div>
  );
}
