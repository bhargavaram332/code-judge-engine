import React from "react";
import { StyleSheet, Text, View } from "react-native";

const VERDICT_STYLES = {
  Accepted: { bg: "#ECFDF5", border: "#A7F3D0", text: "#047857", glyph: "✓" },
  Solved: { bg: "#ECFDF5", border: "#A7F3D0", text: "#047857", glyph: "✓" },
  "Wrong Answer": { bg: "#FEF2F2", border: "#FECACA", text: "#B91C1C", glyph: "✕" },
  "Runtime Error": { bg: "#FEF2F2", border: "#FECACA", text: "#B91C1C", glyph: "!" },
  "Syntax Error": { bg: "#FEF2F2", border: "#FECACA", text: "#B91C1C", glyph: "<>" },
  "Internal Error": { bg: "#FEF2F2", border: "#FECACA", text: "#B91C1C", glyph: "!" },
  "Time Limit Exceeded": { bg: "#FFFBEB", border: "#FDE68A", text: "#B45309", glyph: "⏱" },
  Attempted: { bg: "#FFFBEB", border: "#FDE68A", text: "#B45309", glyph: "•" },
  Running: { bg: "#EFF6FF", border: "#BFDBFE", text: "#1D4ED8", glyph: "⟳" },
  Queued: { bg: "#EFF6FF", border: "#BFDBFE", text: "#1D4ED8", glyph: "…" },
  Pending: { bg: "#EFF6FF", border: "#BFDBFE", text: "#1D4ED8", glyph: "…" },
  Unsolved: { bg: "#F1F5F9", border: "#E2E8F0", text: "#475569", glyph: "—" },
};

export function StatusBadge({ status }) {
  const label = status || "Pending";
  const theme = VERDICT_STYLES[label] || VERDICT_STYLES.Unsolved;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: theme.bg, borderColor: theme.border },
      ]}
      accessibilityRole="text"
      accessibilityLabel={`Status ${label}`}
    >
      <Text style={[styles.glyph, { color: theme.text }]}>{theme.glyph}</Text>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
    </View>
  );
}

export function DifficultyText({ difficulty }) {
  const diff = difficulty || "Easy";
  const color =
    diff === "Easy" ? "#047857" : diff === "Medium" ? "#B45309" : "#B91C1C";
  return <Text style={[styles.diff, { color }]}>{diff}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    gap: 5,
  },
  glyph: {
    fontSize: 12,
    fontWeight: "700",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
  diff: {
    fontSize: 13,
    fontWeight: "700",
  },
});
