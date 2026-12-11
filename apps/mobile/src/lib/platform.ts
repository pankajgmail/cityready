import { Alert, Platform } from "react-native";

export const isWeb = Platform.OS === "web";

export function confirm(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
  if (isWeb) {
    // eslint-disable-next-line no-alert
    if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}

export function notify(title: string, message?: string) {
  if (isWeb) {
    if (typeof window !== "undefined") window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

export async function haptic(kind: "light" | "success" = "light") {
  if (isWeb) return;
  try {
    const H = await import("expo-haptics");
    if (kind === "success") await H.notificationAsync(H.NotificationFeedbackType.Success);
    else await H.impactAsync(H.ImpactFeedbackStyle.Light);
  } catch { /* haptics unavailable */ }
}
