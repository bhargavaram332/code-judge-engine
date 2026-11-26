import React from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { DifficultyText, StatusBadge } from "../components/StatusBadge";

export function ProblemListScreen({
  problems,
  loading,
  refreshing,
  error,
  onRefresh,
  onSelectProblem,
  onOpenSettings,
}) {
  if (loading && problems.length === 0) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#0284C7" />
        <Text style={styles.loadingText}>Loading problems from server...</Text>
      </View>
    );
  }

  if (error && problems.length === 0) {
    return (
      <View style={styles.centerBox}>
        <Text style={styles.errorTitle}>Unable to Reach CodeJudge Server</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <Pressable style={styles.primaryBtn} onPress={onOpenSettings}>
          <Text style={styles.primaryBtnText}>Configure Server IP</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={onRefresh}>
          <Text style={styles.secondaryBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      data={problems}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#0284C7"
        />
      }
      ListEmptyComponent={
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>No published problems available.</Text>
        </View>
      }
      renderItem={({ item, index }) => (
        <Pressable
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          onPress={() => onSelectProblem(index)}
          accessibilityRole="button"
          accessibilityLabel={`Open problem ${item.title}`}
        >
          <View style={styles.cardTopRow}>
            <Text style={styles.problemTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <StatusBadge status={item.solved_status || "Unsolved"} />
          </View>

          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>

          <View style={styles.metaRow}>
            <DifficultyText difficulty={item.difficulty} />
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaText}>
              {(item.tags || []).slice(0, 2).join(" / ") || "Python 3"}
            </Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaText}>
              {(item.sample_tests || []).length} sample / {item.hidden_test_count} hidden
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  centerBox: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#475569",
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 8,
    textAlign: "center",
  },
  errorMessage: {
    fontSize: 14,
    color: "#B91C1C",
    textAlign: "center",
    marginBottom: 18,
  },
  emptyText: {
    fontSize: 15,
    color: "#475569",
  },
  primaryBtn: {
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
  secondaryBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: "#334155",
    fontWeight: "600",
    fontSize: 14,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
  },
  cardPressed: {
    backgroundColor: "#F8FAFC",
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  problemTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  description: {
    fontSize: 14,
    color: "#475569",
    lineHeight: 20,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  metaDot: {
    color: "#94A3B8",
    fontSize: 13,
  },
  metaText: {
    fontSize: 13,
    color: "#64748B",
  },
});
