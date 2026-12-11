import React from "react";
import { View } from "react-native";
import { parseMarkdown, type Citation, type Inline } from "@cityready/core";
import { T } from "./ui";
import { useTheme } from "../theme";
import { openUrl } from "../lib/export";

function Inlines({ parts, citations, size = 15 }: { parts: Inline[]; citations?: Citation[]; size?: number }) {
  const t = useTheme();
  return (
    <>
      {parts.map((p, i) => {
        if (p.cite) {
          const c = citations?.find((x) => x.tag === p.cite);
          return (
            <T key={i} size={size - 3} weight="800" color={t.teal} accessibilityRole={c ? "link" : undefined}
              accessibilityLabel={c ? `Source ${p.cite}: ${c.title}, page ${c.page}` : `Source ${p.cite}`}
              onPress={c ? () => openUrl(c.url) : undefined}
              style={{ backgroundColor: t.tealBg, borderRadius: 6, overflow: "hidden" }}>{` ${p.text} `}</T>
          );
        }
        return <T key={i} size={size} weight={p.bold ? "800" : "400"}>{p.text}</T>;
      })}
    </>
  );
}

/** Renders the AI's limited markdown (paragraphs, bullets, **bold**, [S1] citation pills). */
export function Markdown({ text, citations, size = 15 }: { text: string; citations?: Citation[]; size?: number }) {
  const blocks = parseMarkdown(text);
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((b, i) =>
        b.type === "p" ? (
          <T key={i} size={size}><Inlines parts={b.parts} citations={citations} size={size} /></T>
        ) : (
          <View key={i} style={{ gap: 4 }}>
            {b.items.map((it, j) => (
              <View key={j} style={{ flexDirection: "row", gap: 8, paddingRight: 4 }}>
                <T size={size}>{"•"}</T>
                <T size={size} style={{ flex: 1 }}><Inlines parts={it} citations={citations} size={size} /></T>
              </View>
            ))}
          </View>
        ),
      )}
    </View>
  );
}
