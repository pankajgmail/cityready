import { useColorScheme } from "react-native";

export interface Palette {
  bg: string; card: string; cardAlt: string; border: string;
  ink: string; muted: string; navy: string; navyDeep: string; onNavy: string;
  orange: string; green: string; teal: string; tint: string;
  ok: string; okBg: string; warn: string; warnBg: string; bad: string; badBg: string; req: string; reqBg: string;
  tealBg: string; inputBg: string; shadow: string; scheme: "light" | "dark";
}

export const light: Palette = {
  bg: "#f4f7fa", card: "#ffffff", cardAlt: "#eef3f8", border: "#dbe3ec",
  ink: "#14233f", muted: "#5b6b7b", navy: "#16305c", navyDeep: "#0e2247", onNavy: "#ffffff",
  orange: "#e2401b", green: "#1b6e37", teal: "#1f7a80", tint: "#16305c",
  ok: "#157f3b", okBg: "#e6f4ea", warn: "#a15c00", warnBg: "#fff4dc", bad: "#b42318", badBg: "#fdeceb",
  req: "#1e3a8a", reqBg: "#e8eefc", tealBg: "#e3f3f4", inputBg: "#ffffff", shadow: "#0e2247", scheme: "light",
};

export const dark: Palette = {
  bg: "#0b1220", card: "#131d31", cardAlt: "#1a2740", border: "#26354f",
  ink: "#eaf0f8", muted: "#9fb0c4", navy: "#16305c", navyDeep: "#0e2247", onNavy: "#ffffff",
  orange: "#ff7a57", green: "#58c17a", teal: "#5cc3c9", tint: "#8fb3ff",
  ok: "#5fd48a", okBg: "#12301f", warn: "#f2b24a", warnBg: "#33260c", bad: "#ff8a80", badBg: "#3a1815",
  req: "#9db8ff", reqBg: "#18284d", tealBg: "#10343a", inputBg: "#0f1a2d", shadow: "#000000", scheme: "dark",
};

export function useTheme(): Palette {
  return useColorScheme() === "dark" ? dark : light;
}

/** One colour family per tab: `c` for fills and text, `from`/`to` for the header gradient, `soft` for tinted backgrounds. */
export interface Accent { c: string; from: string; to: string; soft: string; on: string }
export type AccentName = "audit" | "health" | "checklist" | "ai" | "resources" | "brand";

const ACCENTS: Record<AccentName, { light: Accent; dark: Accent }> = {
  audit: { light: { c: "#4f46e5", from: "#4338ca", to: "#2563eb", soft: "#eef0ff", on: "#fff" }, dark: { c: "#a5b4fc", from: "#3730a3", to: "#1d4ed8", soft: "#1e1f4a", on: "#fff" } },
  health: { light: { c: "#059669", from: "#047857", to: "#0d9488", soft: "#e3f7ef", on: "#fff" }, dark: { c: "#6ee7b7", from: "#065f46", to: "#0f766e", soft: "#0f2e27", on: "#fff" } },
  checklist: { light: { c: "#7c3aed", from: "#6d28d9", to: "#c026d3", soft: "#f3ecff", on: "#fff" }, dark: { c: "#c4b5fd", from: "#5b21b6", to: "#a21caf", soft: "#2a1a47", on: "#fff" } },
  ai: { light: { c: "#ea580c", from: "#ea580c", to: "#db2777", soft: "#fff0e6", on: "#fff" }, dark: { c: "#fdba74", from: "#c2410c", to: "#be185d", soft: "#3a1f12", on: "#fff" } },
  resources: { light: { c: "#0891b2", from: "#0e7490", to: "#2563eb", soft: "#e2f6fb", on: "#fff" }, dark: { c: "#67e8f9", from: "#155e75", to: "#1e40af", soft: "#0d2d36", on: "#fff" } },
  brand: { light: { c: "#16305c", from: "#16305c", to: "#1f4f8f", soft: "#e8eefc", on: "#fff" }, dark: { c: "#8fb3ff", from: "#16305c", to: "#1f4f8f", soft: "#18284d", on: "#fff" } },
};

export function accentFor(t: Palette, name: AccentName): Accent {
  return ACCENTS[name][t.scheme];
}

/** Rotating colours for list icons (checklist sections, resources) so long lists aren't one flat colour. */
export const ICON_COLORS = ["#4f46e5", "#059669", "#ea580c", "#7c3aed", "#0891b2", "#db2777", "#ca8a04"] as const;

export const space ={ xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;
export const MIN_TOUCH = 44;
/** Max readable content width on tablets / web. */
export const MAX_WIDTH = 720;

/** Tone -> colours (kept here so screens don't depend on component files). */
export function toneColorsFor(t: Palette, tone: "ok" | "warn" | "bad" | "req" | "teal" | "neutral"): { fg: string; bg: string } {
  switch (tone) {
    case "ok": return { fg: t.ok, bg: t.okBg };
    case "warn": return { fg: t.warn, bg: t.warnBg };
    case "bad": return { fg: t.bad, bg: t.badBg };
    case "req": return { fg: t.req, bg: t.reqBg };
    case "teal": return { fg: t.teal, bg: t.tealBg };
    default: return { fg: t.muted, bg: t.cardAlt };
  }
}
