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

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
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
