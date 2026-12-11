import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { MODERATION_MESSAGE, checkText } from "@cityready/core";
import { useApp } from "../state/AppState";
import type { ModerationHit } from "../lib/api";
import { Icon, T } from "./ui";
import { space, useTheme } from "../theme";

/** True when the text has no profanity. Debounced so typing stays smooth; recheck with `isClean` on submit. */
export function useLiveClean(text: string, delay = 250): boolean {
  const { appConfig } = useApp();
  const [clean, setClean] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setClean(checkText(text, appConfig.moderation).ok), delay);
    return () => clearTimeout(id);
  }, [text, appConfig.moderation, delay]);
  return clean;
}

export function useIsClean() {
  const { appConfig } = useApp();
  return React.useCallback((s: string) => checkText(s, appConfig.moderation).ok, [appConfig.moderation]);
}

/** Message shown under a free-text field: live profanity warning and/or the server's strike notice. */
export function FieldNote({ clean, hit }: { clean: boolean; hit?: ModerationHit | null }) {
  const t = useTheme();
  const { appConfig } = useApp();
  if (clean && !hit) return null;
  const max = appConfig.moderation.strikesToFlag;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 6, marginTop: 6, marginBottom: space.sm }}>
      <Icon name="alert-circle" size={15} color={t.bad} />
      <View style={{ flex: 1 }}>
        <T size={13} color={t.bad}>{hit ? hit.message || MODERATION_MESSAGE : MODERATION_MESSAGE}</T>
        {hit && hit.strikes > 0 ? (
          <T size={13} weight="700" color={t.bad}>
            Strike {hit.strikes} of {max}.{hit.flagged ? " Your account has been flagged for review." : ""}
          </T>
        ) : null}
      </View>
    </View>
  );
}
