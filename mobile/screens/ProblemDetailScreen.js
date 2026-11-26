import React, { useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Markdown from "react-native-markdown-display";
import { DifficultyText, StatusBadge } from "../components/StatusBadge";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const markdownStyles = {
  body: {
    color: "#0F172A",
    fontSize: 15,
    lineHeight: 24,
  },
  heading1: {
    fontSize: 20,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 6,
    color: "#0F172A",
  },
  heading2: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 6,
    color: "#0F172A",
  },
  heading3: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 4,
    color: "#0F172A",
  },
  code_inline: {
    backgroundColor: "#F1F5F9",
    color: "#0F172A",
    fontFamily: "monospace",
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  fence: {
    backgroundColor: "#0F172A",
    color: "#F8FAFC",
    fontFamily: "monospace",
    fontSize: 13,
    padding: 12,
    borderRadius: 8,
    marginVertical: 8,
  },
};

export function ProblemDetailScreen({
  problems,
  initialIndex,
  submissions,
  onBack,
  onOpenResults,
}) {
  const pagerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(initialIndex || 0);

  function goToIndex(nextIndex) {
    if (nextIndex < 0 || nextIndex >= problems.length) return;
    setActiveIndex(nextIndex);
    pagerRef.current?.scrollToIndex({ index: nextIndex, animated: true });
  }

  return (
    <View style={styles.container}>
      {/* Top Pager Toolbar */}
      <View style={styles.toolbar}>
        <Pressable style={styles.backBtn} onPress={onBack} accessibilityRole="button">
          <Text style={styles.backBtnText}>← Problems</Text>
        </Pressable>

        <Text style={styles.pagerCounter}>
          {activeIndex + 1} / {problems.length} (Swipe)
        </Text>

        <View style={styles.pagerArrows}>
          <Pressable
            style={[styles.arrowBtn, activeIndex === 0 && styles.arrowDisabled]}
            onPress={() => goToIndex(activeIndex - 1)}
            disabled={activeIndex === 0}
          >
            <Text style={styles.arrowText}>Prev</Text>
          </Pressable>
          <Pressable
            style={[
              styles.arrowBtn,
              activeIndex >= problems.length - 1 && styles.arrowDisabled,
            ]}
            onPress={() => goToIndex(activeIndex + 1)}
            disabled={activeIndex >= problems.length - 1}
          >
            <Text style={styles.arrowText}>Next</Text>
          </Pressable>
        </View>
      </View>

      {/* Horizontal Swipe Pager across problems */}
      <FlatList
        ref={pagerRef}
        data={problems}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={Math.min(initialIndex || 0, Math.max(0, problems.length - 1))}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          if (idx >= 0 && idx < problems.length) {
            setActiveIndex(idx);
          }
        }}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const latestSub = submissions.find((s) => s.problem_id === item.id);
          return (
            <ScrollView
              style={{ width: SCREEN_WIDTH }}
              contentContainerStyle={styles.pageContent}
            >
              <View style={styles.headerCard}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>{item.title}</Text>
                  <StatusBadge status={item.solved_status || "Unsolved"} />
                </View>

                <View style={styles.metaRow}>
                  <DifficultyText difficulty={item.difficulty} />
                  <Text style={styles.metaDot}>·</Text>
                  <Text style={styles.metaText}>Time Limit: {item.time_limit}s</Text>
                  <Text style={styles.metaDot}>·</Text>
                  <Text style={styles.metaText}>
                    {(item.tags || []).join(", ") || "Python"}
                  </Text>
                </View>

                <View style={styles.signatureBox}>
                  <Text style={styles.signatureLabel}>Function Signature</Text>
                  <Text style={styles.signatureCode}>
                    {item.function_signature || `def ${item.function_name}():`}
                  </Text>
                </View>
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>Problem Statement</Text>
                <Markdown style={markdownStyles}>{item.markdown_statement}</Markdown>
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>Constraints</Text>
                <Text style={styles.monoBody}>{item.constraints}</Text>
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>Sample Test Cases</Text>
                {(item.sample_tests || []).map((tc, idx) => (
                  <View key={tc.id || idx} style={styles.sampleCard}>
                    <Text style={styles.sampleTitle}>
                      Sample {idx + 1}
                      {tc.description ? ` — ${tc.description}` : ""}
                    </Text>
                    <Text style={styles.sampleLabel}>Arguments:</Text>
                    <Text style={styles.sampleCode}>
                      {JSON.stringify(tc.input_args)}
                    </Text>
                    <Text style={styles.sampleLabel}>Expected Output:</Text>
                    <Text style={styles.sampleCode}>
                      {JSON.stringify(tc.expected_output)}
                    </Text>
                  </View>
                ))}
                <Text style={styles.hiddenNote}>
                  Evaluated against {item.hidden_test_count} hidden test(s) upon submission.
                </Text>
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>Latest Submission Status</Text>
                {latestSub ? (
                  <View>
                    <View style={styles.latestRow}>
                      <StatusBadge status={latestSub.verdict} />
                      <Text style={styles.latestCounts}>
                        {latestSub.passed_count} / {latestSub.total_count} passed ·{" "}
                        {latestSub.execution_time_ms} ms
                      </Text>
                    </View>
                    <Text style={styles.latestSummary}>
                      {latestSub.summary_message}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.metaText}>
                    No submissions yet for this problem. Submit your Python code from the web workspace.
                  </Text>
                )}

                <Pressable
                  style={styles.resultsBtn}
                  onPress={() => onOpenResults(item.id)}
                  accessibilityRole="button"
                >
                  <Text style={styles.resultsBtnText}>Open Results Viewer</Text>
                </Pressable>
              </View>
            </ScrollView>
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
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  backBtn: {
    minHeight: 40,
    justifyContent: "center",
    paddingRight: 8,
  },
  backBtnText: {
    color: "#0284C7",
    fontWeight: "700",
    fontSize: 14,
  },
  pagerCounter: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
  },
  pagerArrows: {
    flexDirection: "row",
    gap: 6,
  },
  arrowBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  arrowDisabled: {
    opacity: 0.4,
  },
  arrowText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#0F172A",
  },
  pageContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  headerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  metaDot: {
    color: "#94A3B8",
  },
  metaText: {
    fontSize: 13,
    color: "#475569",
  },
  signatureBox: {
    backgroundColor: "#F1F5F9",
    borderRadius: 8,
    padding: 10,
  },
  signatureLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
    marginBottom: 4,
  },
  signatureCode: {
    fontFamily: "monospace",
    fontSize: 13,
    color: "#0F172A",
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 10,
  },
  monoBody: {
    fontFamily: "monospace",
    fontSize: 13,
    color: "#334155",
    lineHeight: 20,
  },
  sampleCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  sampleTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
  },
  sampleLabel: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
  },
  sampleCode: {
    fontFamily: "monospace",
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
    padding: 6,
    borderRadius: 4,
    marginTop: 2,
  },
  hiddenNote: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  latestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
    flexWrap: "wrap",
  },
  latestCounts: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  latestSummary: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 4,
  },
  resultsBtn: {
    marginTop: 12,
    minHeight: 46,
    borderRadius: 8,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  resultsBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
});
