import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import {
  FONTS,
  MAP_LANGUAGES,
  MAP_THEMES,
  type LocatorSettings,
} from "../lib/settings";
import {
  BUILTIN_PINS,
  BUILTIN_PIN_PREFIX,
  MAX_PIN_DATA_URL_LENGTH,
  type BuiltinPin,
} from "../lib/pins";
import { Flash, type ActionResult } from "./Flash";

// Rough swatches so merchants can tell themes apart at a glance.
const SWATCH: Record<string, string> = {
  streets: "linear-gradient(135deg,#f2efe9 55%,#aad3df 55%)",
  bright: "linear-gradient(135deg,#f8f4f0 55%,#9fd3f0 55%)",
  light: "linear-gradient(135deg,#fafaf8 55%,#d4dadc 55%)",
  midnight: "linear-gradient(135deg,#2b2b2b 55%,#0f1a24 55%)",
  fiord: "linear-gradient(135deg,#45516e 55%,#38435c 55%)",
  satellite: "linear-gradient(135deg,#5b6b3a 45%,#1f3b4d 45%)",
  grayscale: "linear-gradient(135deg,#f4f4f4 55%,#cfcfcf 55%)",
  mono: "linear-gradient(135deg,#ececec 55%,#bdbdbd 55%)",
  vintage: "linear-gradient(135deg,#efe3cc 55%,#c9b99a 55%)",
  pastel: "linear-gradient(135deg,#f7f2ee 55%,#c3e1ee 55%)",
  vivid: "linear-gradient(135deg,#fff3e0 55%,#58c2f5 55%)",
  ocean: "linear-gradient(135deg,#e7f1f5 55%,#6fa9c4 55%)",
  noir: "linear-gradient(135deg,#1c1c1c 55%,#050505 55%)",
  dusk: "linear-gradient(135deg,#5a4e6e 55%,#3d3552 55%)",
};

export function DesignEditor({
  settings: initial,
  publicId,
  pinUpload = "inline",
}: {
  settings: LocatorSettings;
  publicId: string;
  // "shopify": upload to the shop's Shopify Files (embedded admin).
  // "inline": store the resized image in the settings (web dashboard).
  pinUpload?: "shopify" | "inline";
}) {
  const fetcher = useFetcher<ActionResult>();
  const [s, setS] = useState<LocatorSettings>(initial);
  const frame = useRef<HTMLIFrameElement>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);

  // Push every change to the preview iframe without reloading it.
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      { type: "findly:settings", settings: s },
      "*",
    );
  }, [s]);

  function set<K extends keyof LocatorSettings>(k: K, v: LocatorSettings[K]) {
    setS((prev) => ({ ...prev, [k]: v }));
  }

  function save() {
    const fd = new FormData();
    fd.set("intent", "save_settings");
    for (const [k, v] of Object.entries(s)) {
      if (typeof v === "boolean") {
        if (v) fd.set(k, "on");
      } else fd.set(k, String(v));
    }
    fetcher.submit(fd, { method: "post" });
  }

  return (
    <div className="ui">
      <Flash data={fetcher.state === "idle" ? fetcher.data : undefined} />
      <div className="ui-design">
        <div>
          <div className="ui-card">
            <div className="ui-card-head">
              <h2>Map theme</h2>
            </div>
            <div className="ui-themes">
              {MAP_THEMES.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  className="ui-theme"
                  aria-pressed={s.theme === t.id}
                  onClick={() => set("theme", t.id)}
                >
                  <div
                    className="ui-theme-swatch"
                    style={{ background: SWATCH[t.id] }}
                  />
                  {t.name}
                </button>
              ))}
            </div>
            <label className="ui-field" style={{ marginTop: 12 }}>
              <span>Map label language</span>
              <select
                value={s.language}
                onChange={(e) => set("language", e.target.value)}
              >
                {MAP_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="ui-card">
            <h2 style={{ marginBottom: 12 }}>Brand</h2>
            <PinPicker
              value={s.pinIconUrl}
              color={s.primaryColor}
              mode={pinUpload}
              onChange={(v) => set("pinIconUrl", v)}
            />
            <div className="ui-grid">
              <div className="ui-grid ui-grid-3">
                {(
                  [
                    ["primaryColor", "Accent"],
                    ["textColor", "Text"],
                    ["backgroundColor", "Background"],
                  ] as const
                ).map(([k, label]) => (
                  <label className="ui-field" key={k}>
                    <span>{label}</span>
                    <span className="ui-row">
                      <input
                        type="color"
                        value={s[k]}
                        onChange={(e) => set(k, e.target.value)}
                      />
                      <code className="small">{s[k]}</code>
                    </span>
                  </label>
                ))}
              </div>
              <label className="ui-field">
                <span>Font</span>
                <select
                  value={s.fontFamily}
                  onChange={(e) => set("fontFamily", e.target.value)}
                >
                  {FONTS.map((f) => (
                    <option key={f} value={f}>
                      {f === "system-ui" ? "System default" : f}
                    </option>
                  ))}
                </select>
                <small>Font changes show in the preview after saving.</small>
              </label>
              <label className="ui-field">
                <span>Corner roundness: {s.borderRadius}px</span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={s.borderRadius}
                  onChange={(e) => set("borderRadius", Number(e.target.value))}
                />
              </label>
            </div>
          </div>

          <div className="ui-card">
            <h2 style={{ marginBottom: 12 }}>Layout & text</h2>
            <div className="ui-grid">
              <label className="ui-field">
                <span>Heading</span>
                <input
                  type="text"
                  value={s.title}
                  onChange={(e) => set("title", e.target.value)}
                />
              </label>
              <label className="ui-field">
                <span>Search placeholder</span>
                <input
                  type="text"
                  value={s.searchPlaceholder}
                  onChange={(e) => set("searchPlaceholder", e.target.value)}
                />
              </label>
              <div className="ui-grid ui-grid-2">
                <label className="ui-field">
                  <span>List position</span>
                  <select
                    value={s.listPosition}
                    onChange={(e) =>
                      set("listPosition", e.target.value as "left" | "right")
                    }
                  >
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <label className="ui-field">
                  <span>Distance units</span>
                  <select
                    value={s.units}
                    onChange={(e) =>
                      set("units", e.target.value as "km" | "mi")
                    }
                  >
                    <option value="km">Kilometers</option>
                    <option value="mi">Miles</option>
                  </select>
                </label>
              </div>
              <label className="ui-check">
                <input
                  type="checkbox"
                  checked={s.showCategoryFilter}
                  onChange={(e) => set("showCategoryFilter", e.target.checked)}
                />
                Show category filter
              </label>
              <label className="ui-check">
                <input
                  type="checkbox"
                  checked={s.showDirections}
                  onChange={(e) => set("showDirections", e.target.checked)}
                />
                Show &ldquo;Directions&rdquo; button
              </label>
            </div>
          </div>

          <div className="ui-card">
            <h2 style={{ marginBottom: 12 }}>Starting position</h2>
            <div className="ui-grid">
              <label className="ui-field">
                <span>When the map opens</span>
                <select
                  value={s.initialView}
                  onChange={(e) =>
                    set("initialView", e.target.value as "fit" | "fixed")
                  }
                >
                  <option value="fit">Zoom to show all locations</option>
                  <option value="fixed">Start at a fixed position</option>
                </select>
              </label>
              {s.initialView === "fixed" && (
                <div className="ui-grid ui-grid-3">
                  <label className="ui-field">
                    <span>Latitude</span>
                    <input
                      type="number"
                      step="any"
                      value={s.defaultLat}
                      onChange={(e) =>
                        set("defaultLat", Number(e.target.value))
                      }
                    />
                  </label>
                  <label className="ui-field">
                    <span>Longitude</span>
                    <input
                      type="number"
                      step="any"
                      value={s.defaultLng}
                      onChange={(e) =>
                        set("defaultLng", Number(e.target.value))
                      }
                    />
                  </label>
                  <label className="ui-field">
                    <span>Zoom (1–18)</span>
                    <input
                      type="number"
                      min={1}
                      max={18}
                      value={s.defaultZoom}
                      onChange={(e) =>
                        set("defaultZoom", Number(e.target.value))
                      }
                    />
                  </label>
                </div>
              )}
              <label className="ui-check">
                <input
                  type="checkbox"
                  checked={s.useVisitorLocation}
                  onChange={(e) => set("useVisitorLocation", e.target.checked)}
                />
                Center on the visitor if they&apos;ve already shared their
                location
              </label>
            </div>
          </div>

          <div className="ui-card">
            <h2 style={{ marginBottom: 12 }}>Analytics</h2>
            <label className="ui-field">
              <span>Nearby search radius (km)</span>
              <input
                type="number"
                min={1}
                max={1000}
                value={s.searchRadiusKm}
                onChange={(e) => set("searchRadiusKm", Number(e.target.value))}
              />
              <small>
                Search insights flag searches with no matching store within this
                distance. The locator still suggests the nearest stores.
              </small>
            </label>
            <label className="ui-check">
              <input
                type="checkbox"
                checked={s.googleAnalytics}
                onChange={(e) => set("googleAnalytics", e.target.checked)}
              />
              Send events to Google Analytics on my site
            </label>
            <p className="muted small" style={{ marginTop: 6 }}>
              Sends store_locator_search, store_locator_location_view and
              store_locator_directions events to gtag or the GTM dataLayer.
            </p>
          </div>
        </div>

        <div className="ui-design-preview">
          <div className="ui-row" style={{ marginBottom: 10 }}>
            <strong>Live preview</strong>
            <span className="ui-spacer" />
            {dirty && <span className="muted small">Unsaved changes</span>}
            <button
              type="button"
              className="ui-btn"
              disabled={!dirty}
              onClick={() => setS(initial)}
            >
              Reset
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              disabled={!dirty || fetcher.state !== "idle"}
              onClick={save}
            >
              {fetcher.state !== "idle" ? "Saving…" : "Save"}
            </button>
          </div>
          <iframe
            ref={frame}
            title="Store locator preview"
            src={`/locator/${publicId}?preview=1`}
            allow="geolocation"
            onLoad={() =>
              frame.current?.contentWindow?.postMessage(
                { type: "findly:settings", settings: s },
                "*",
              )
            }
          />
        </div>
      </div>
    </div>
  );
}

function PinGlyph({ pin, color }: { pin: BuiltinPin; color: string }) {
  return (
    <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
      {pin.parts.map((d, i) =>
        i === 0 ? (
          <path
            key={i}
            d={d}
            fill={color}
            stroke="#fff"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        ) : (
          <path key={i} d={d} fill="#fff" />
        ),
      )}
    </svg>
  );
}

// Resize to a small square PNG. The image keeps its aspect ratio and sits on
// the bottom edge, where the map anchors the pin.
async function imageToPinDataUrl(file: File, size: number): Promise<string> {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w0 = img.naturalWidth || size;
    const h0 = img.naturalHeight || size;
    const scale = Math.min(size / w0, size / h0);
    const w = w0 * scale;
    const h = h0 * scale;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (size - w) / 2, size - h, w, h);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(src);
  }
}

function PinPicker({
  value,
  color,
  mode,
  onChange,
}: {
  value: string;
  color: string;
  mode: "shopify" | "inline";
  onChange: (v: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const uploader = useFetcher<{ pinUrl?: string; error?: string }>();
  const [error, setError] = useState("");
  const [resizing, setResizing] = useState(false);
  const busy = resizing || uploader.state !== "idle";

  // Use the Shopify Files URL once the upload finishes.
  const result = uploader.state === "idle" ? uploader.data : undefined;
  const [handled, setHandled] = useState<typeof result>(undefined);
  if (result && result !== handled) {
    setHandled(result);
    if (result.pinUrl) onChange(result.pinUrl);
    setError(result.error ?? "");
  }
  const isCustom = value !== "" && !value.startsWith(BUILTIN_PIN_PREFIX);
  const isUrl = /^https:\/\//i.test(value);
  const [urlText, setUrlText] = useState(isUrl ? value : "");
  const [seenValue, setSeenValue] = useState(value);
  // Follow outside changes (picking a built-in pin, Reset) without
  // clobbering a URL that is still being typed.
  if (seenValue !== value) {
    setSeenValue(value);
    setUrlText(isUrl ? value : "");
  }

  async function upload(file: File | undefined) {
    setError("");
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      setError("Choose a PNG, JPEG, WebP, or SVG image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Choose an image smaller than 5 MB.");
      return;
    }
    setResizing(true);
    try {
      if (mode === "shopify") {
        const fd = new FormData();
        fd.set("intent", "upload_pin");
        fd.set("image", await imageToPinDataUrl(file, 192));
        uploader.submit(fd, { method: "post" });
        return;
      }
      const dataUrl = await imageToPinDataUrl(file, 96);
      if (dataUrl.length > MAX_PIN_DATA_URL_LENGTH) {
        setError("That image is too detailed. Try a simpler icon.");
        return;
      }
      onChange(dataUrl);
    } catch {
      setError("That image could not be read. Try another file.");
    } finally {
      setResizing(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="ui-field">
      <span>Map pin</span>
      <div className="ui-themes" role="group" aria-label="Map pin">
        <button
          type="button"
          className="ui-theme"
          aria-pressed={value === ""}
          onClick={() => onChange("")}
        >
          <div className="ui-pin-swatch">
            <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
              <circle cx="12" cy="12" r="5.5" fill={color} stroke="#fff" strokeWidth={2} />
            </svg>
          </div>
          Dot
        </button>
        {BUILTIN_PINS.map((p) => (
          <button
            type="button"
            key={p.id}
            className="ui-theme"
            aria-pressed={value === BUILTIN_PIN_PREFIX + p.id}
            onClick={() => onChange(BUILTIN_PIN_PREFIX + p.id)}
          >
            <div className="ui-pin-swatch">
              <PinGlyph pin={p} color={color} />
            </div>
            {p.name}
          </button>
        ))}
        {isCustom && (
          <button type="button" className="ui-theme" aria-pressed>
            <div className="ui-pin-swatch">
              <img src={value} alt="" width={34} height={34} />
            </div>
            Custom
          </button>
        )}
      </div>
      <div className="ui-row" style={{ marginTop: 8 }}>
        <button
          type="button"
          className="ui-btn"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          {busy
            ? mode === "shopify"
              ? "Uploading…"
              : "Processing…"
            : isCustom
              ? "Replace image"
              : "Upload image"}
        </button>
        {isCustom && (
          <button
            type="button"
            className="ui-btn ui-btn-link"
            onClick={() => onChange(BUILTIN_PIN_PREFIX + "pin")}
          >
            Remove custom image
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          hidden
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>
      <label className="ui-field" style={{ marginTop: 8 }}>
        <small>Or use a public image URL</small>
        <input
          type="url"
          value={urlText}
          onChange={(e) => {
            const v = e.target.value.trim();
            setUrlText(e.target.value);
            if (/^https:\/\/./i.test(v)) onChange(v);
            else if (!v && isUrl) onChange(BUILTIN_PIN_PREFIX + "pin");
          }}
          placeholder="https://example.com/pin.png"
        />
      </label>
      {error && (
        <small role="alert" style={{ color: "var(--ui-danger)" }}>
          {error}
        </small>
      )}
      <small>
        Built-in pins use your accent color. Uploads are resized to fit a
        square, with the bottom edge on the store&apos;s location
        {mode === "shopify" ? ", and saved to Content > Files in Shopify" : ""}.
        Per-location icons override this pin.
      </small>
    </div>
  );
}
