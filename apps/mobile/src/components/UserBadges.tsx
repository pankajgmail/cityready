import React from "react";
import { View } from "react-native";
import type { UserProfile } from "@cityready/core";
import { Pill } from "./ui";

export function UserBadges({ u }: { u: UserProfile }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {u.status === "blocked" ? <Pill tone="bad" icon="slash" label="Blocked" /> : null}
      {u.flagged ? <Pill tone="warn" icon="flag" label="Flagged" /> : null}
      {u.isAdmin ? <Pill tone="req" icon="shield" label="Admin" /> : null}
    </View>
  );
}
