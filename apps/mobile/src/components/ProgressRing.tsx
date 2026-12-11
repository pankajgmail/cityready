import React from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../theme";
import { T } from "./ui";

export function ProgressRing({ percent, size = 112, stroke = 12 }: { percent: number; size?: number; stroke?: number }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = percent >= 100 ? t.ok : percent >= 34 ? t.green : t.orange;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Checklist ${percent} percent complete`} accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.cardAlt} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - Math.min(100, percent) / 100)} rotation={-90} origin={`${size / 2}, ${size / 2}`} />
      </Svg>
      <T size={26} weight="800">{percent}%</T>
    </View>
  );
}
