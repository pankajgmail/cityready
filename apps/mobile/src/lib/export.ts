import { Platform, Share } from "react-native";
import { buildIcs, type CalendarEvent } from "@cityready/core";
import { notify, isWeb } from "./platform";

function webDownload(filename: string, mime: string, content: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Shares (native) or downloads (web) an .ics file with the given events. */
export async function shareIcs(events: CalendarEvent[], filename = "cityready-deadlines.ics") {
  const ics = buildIcs(events);
  if (isWeb) return webDownload(filename, "text/calendar", ics);
  const { File, Paths } = await import("expo-file-system");
  const Sharing = await import("expo-sharing");
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(ics);
  if (!(await Sharing.isAvailableAsync())) return notify("Sharing isn't available on this device.");
  await Sharing.shareAsync(file.uri, { mimeType: "text/calendar", UTI: "public.calendar-event", dialogTitle: "Add to calendar" });
}

const CAL_NAME = "CityReady";
const ALARM_MINUTES = -14 * 24 * 60;

/**
 * Adds all-day events (with a 14-day alarm) to a "CityReady" calendar on the device.
 * Returns the number of events added, or null if permission was denied / unsupported.
 */
export async function addToDeviceCalendar(events: CalendarEvent[]): Promise<number | null> {
  if (isWeb) return null;
  const Cal = await import("expo-calendar/legacy");
  const perm = await Cal.requestCalendarPermissionsAsync();
  if (!perm.granted) return null;

  const existing = await Cal.getCalendarsAsync(Cal.EntityTypes.EVENT);
  let calId = existing.find((c) => c.title === CAL_NAME && c.allowsModifications)?.id;
  if (!calId) {
    if (Platform.OS === "ios") {
      const def = await Cal.getDefaultCalendarAsync();
      calId = await Cal.createCalendarAsync({
        title: CAL_NAME, color: "#16305c", entityType: Cal.EntityTypes.EVENT, sourceId: def.source.id, source: def.source, name: CAL_NAME,
      });
    } else {
      calId = await Cal.createCalendarAsync({
        title: CAL_NAME, color: "#16305c", entityType: Cal.EntityTypes.EVENT, name: CAL_NAME,
        source: { isLocalAccount: true, name: CAL_NAME, type: Cal.SourceType.LOCAL },
        ownerAccount: "personal", accessLevel: Cal.CalendarAccessLevel.OWNER,
      });
    }
  }
  const existingEvents = await Cal.getEventsAsync(
    [calId],
    new Date(Math.min(...events.map((e) => e.date.getTime())) - 86400000),
    new Date(Math.max(...events.map((e) => e.date.getTime())) + 2 * 86400000),
  );
  let added = 0;
  for (const ev of events) {
    const start = new Date(ev.date.getFullYear(), ev.date.getMonth(), ev.date.getDate());
    const end = new Date(start); end.setDate(end.getDate() + 1);
    // Skip events we've already created (same title and day) so tapping twice doesn't duplicate.
    if (existingEvents.some((x) => x.title === ev.title && new Date(x.startDate).toDateString() === start.toDateString())) continue;
    await Cal.createEventAsync(calId, {
      title: ev.title, startDate: start, endDate: end, allDay: true, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      alarms: [{ relativeOffset: ALARM_MINUTES }],
    });
    added++;
  }
  return added;
}

export async function shareText(message: string, title?: string) {
  if (isWeb) {
    const nav = navigator as Navigator & { share?: (d: { title?: string; text?: string }) => Promise<void> };
    if (nav.share) { try { await nav.share({ title, text: message }); return; } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(message); notify("Copied to clipboard"); } catch { /* ignore */ }
    return;
  }
  await Share.share({ message, title });
}

/** Native: render HTML to PDF and open the share sheet. Web: open the print dialog. */
export async function sharePdf(html: string) {
  const Print = await import("expo-print");
  if (isWeb) { await Print.printAsync({ html }); return; }
  const { uri } = await Print.printToFileAsync({ html });
  const Sharing = await import("expo-sharing");
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: "Share gap list" });
}

export async function copyText(text: string) {
  const Clipboard = await import("expo-clipboard");
  await Clipboard.setStringAsync(text);
}

export async function openUrl(url: string) {
  if (/^mailto:/i.test(url)) { const { Linking } = await import("react-native"); return Linking.openURL(url); }
  const WB = await import("expo-web-browser");
  await WB.openBrowserAsync(url);
}
