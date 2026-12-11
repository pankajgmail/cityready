import { Platform } from "react-native";

/** Token storage: expo-secure-store (Keychain / Keystore) on native, localStorage on web. */
const isWeb = Platform.OS === "web";

export async function secureGet(key: string): Promise<string | null> {
  try {
    if (isWeb) return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
    const S = await import("expo-secure-store");
    return await S.getItemAsync(key);
  } catch { return null; }
}

export async function secureSet(key: string, value: string): Promise<void> {
  try {
    if (isWeb) { if (typeof localStorage !== "undefined") localStorage.setItem(key, value); return; }
    const S = await import("expo-secure-store");
    await S.setItemAsync(key, value);
  } catch { /* storage unavailable: session lasts until the app closes */ }
}

export async function secureDelete(key: string): Promise<void> {
  try {
    if (isWeb) { if (typeof localStorage !== "undefined") localStorage.removeItem(key); return; }
    const S = await import("expo-secure-store");
    await S.deleteItemAsync(key);
  } catch { /* ignore */ }
}
