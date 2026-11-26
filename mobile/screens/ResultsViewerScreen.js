import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBadge } from "../components/StatusBadge";

export function ResultsViewerScreen({
  submissions,
  loading,
  refreshing,
  isPolling,
  filterProblemId,
  onClearFilter,
  onRefresh,
}) {
  const [expandedId, setExpandedId] = useState(
    submissions[0]?.id || null
  );

  const visibleSubmissions = filterProblemId
    ? submissions.filter((s) => s.problem_id === filterProblemId)
    : submissions;

  if (loading && submissions.length === 0) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#0284C7" />
        <Text style={styles.loadingText}>Loading submission results...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isPolling ? (
        <View style={styles.pollingBanner}>
          <ActivityIndicator size="small" color="#1D4ED8" />
          <Text style={styles.pollingText}>
            Live updates active — polling every 1.5s until judging finishes...
          </Text>
        </View>
      ) : null}

      {filterProblemId ? (
        <View style={styles.filterBar}>
          <Text style={styles.filterText}>Filtered to selected problem</Text>
          <Pressable onPress={onClearFilter} style={styles.clearFilterBtn}>
            <Text style={styles.clearFilterText}>Show All</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={visibleSubmissions}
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
            <Text style={styles.emptyText}>No submissions recorded yet.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isExpanded = expandedId === item.id;
          return (
            <View style={styles.card}>
              <Pressable
                style={styles.cardHeader}
                onPress={() => setExpandedId(isExpanded ? null : item.id)}
                accessibilityRole="button"
              >
                <View style={styles.headerLeft}>
                  <Text style={styles.probTitle}>
                    {item.problem_title || item.problem_id}
                  </Text>
                  <Text style={styles.subMeta}>
                    {item.passed_count}/{item.total_count} passed ·{" "}
                    {item.execution_time_ms} ms
                  </Text>
                </View>
                <StatusBadge status={item.verdict} />
              </Pressable>

              {item.summary_message ? (
                <Text style={styles.summaryText}>{item.summary_message}</Text>
              ) : null}

              {item.error_message ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorBoxText}>{item.error_message}</Text>
                </View>
              ) : null}

              {isExpanded ? (
                <View style={styles.testsSection}>
                  <Text style={styles.testsHeading}>Per-Test Results</Text>
                  {(item.test_results || []).length === 0 ? (
                    <Text style={styles.noTestsText}>
                      No per-test breakdown available.
                    </Text>
                  ) : (
                    (item.test_results || []).map((tr) => (
                      <View key={tr.test_index} style={styles.testRow}>
                        <View style={styles.testRowLeft}>
                          <Text style={styles.testLabel}>
                            {tr.test_type === "sample" ? "Sample" : "Hidden"} Test #
                            {tr.test_index}
                          </Text>
                          <Text style={styles.testTime}>
                            {tr.execution_time_ms} ms
                          </Text>
                        </View>
                        <StatusBadge
                          status={tr.passed ? "Accepted" : tr.verdict || "Wrong Answer"}
                        />
                      </View>
                    ))
                  )}
                </View>
              ) : null}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  centerBox: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 10,
    color: "#475569",
  },
  emptyText: {
    fontSize: 15,
    color: "#475569",
  },
  pollingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    borderBottomWidth: 1,
    borderBottomColor: "#BFDBFE",
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pollingText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#1D4ED8",
  },
  filterBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#F1F5F9",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  filterText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },
  clearFilterBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0284C7",
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
  },
  headerLeft: {
    flex: 1,
  },
  probTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  subMeta: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  summaryText: {
    fontSize: 13,
    color: "#334155",
    marginTop: 8,
  },
  errorBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 6,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  errorBoxText: {
    fontFamily: "monospace",
    fontSize: 12,
    color: "#B91C1C",
  },
  testsSection: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    gap: 8,
  },
  testsHeading: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  noTestsText: {
    fontSize: 12,
    color: "#64748B",
  },
  testRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  testRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  testLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  testTime: {
    fontSize: 12,
    color: "#64748B",
  },
});
