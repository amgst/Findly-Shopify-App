// Built-in map pins. Paths use a 24x24 viewBox and the pin's tip sits at the
// bottom centre (12, 24) because the widget anchors icons at the bottom.
// The first part is the body (accent colour, white outline); the rest are
// white glyphs. Keep in sync with BUILTIN_PINS in public/widget/locator.js.

export type BuiltinPin = { id: string; name: string; parts: string[] };

const DROP =
  "M12 1.5C7.3 1.5 3.5 5.2 3.5 9.8c0 6 8.5 12.7 8.5 12.7s8.5-6.7 8.5-12.7c0-4.6-3.8-8.3-8.5-8.3z";

export const BUILTIN_PINS: BuiltinPin[] = [
  { id: "pin", name: "Pin", parts: [DROP, "M12 6.6a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z"] },
  {
    id: "bag",
    name: "Shop",
    parts: [
      DROP,
      "M8.6 9h6.8l.6 5H8zM10.2 9V8.2a1.8 1.8 0 0 1 3.6 0V9h-.9v-.8a.9.9 0 0 0-1.8 0V9z",
    ],
  },
  { id: "home", name: "Home", parts: [DROP, "M12 6.2l4 3.3V14h-2.6v-2.6h-2.8V14H8V9.5z"] },
  {
    id: "star",
    name: "Star",
    parts: [
      DROP,
      "M12 6L13 8.62L15.8 8.76L13.62 10.53L14.35 13.24L12 11.7L9.65 13.24L10.38 10.53L8.2 8.76L11 8.62Z",
    ],
  },
  {
    id: "heart",
    name: "Heart",
    parts: [
      DROP,
      "M12 13.6s-3.6-2.2-3.6-4.6c0-1.2.9-2 1.9-2 .7 0 1.3.4 1.7 1 .4-.6 1-1 1.7-1 1 0 1.9.8 1.9 2 0 2.4-3.6 4.6-3.6 4.6z",
    ],
  },
  { id: "flag", name: "Flag", parts: ["M11.1 2.5h1.8v20h-1.8zM12.9 3h8.6l-2.6 4 2.6 4h-8.6z"] },
];

export const BUILTIN_PIN_PREFIX = "builtin:";

export function isBuiltinPin(v: string) {
  return BUILTIN_PINS.some((p) => BUILTIN_PIN_PREFIX + p.id === v);
}

// Uploaded pins are resized in the browser and stored inline.
export const PIN_DATA_URL =
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
export const MAX_PIN_DATA_URL_LENGTH = 150_000;

export function isValidPinIcon(v: unknown): v is string {
  if (typeof v !== "string") return false;
  if (v === "" || isBuiltinPin(v)) return true;
  if (v.startsWith("data:"))
    return v.length <= MAX_PIN_DATA_URL_LENGTH && PIN_DATA_URL.test(v);
  return /^https:\/\//i.test(v) && v.length <= 1000;
}
