import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { ServerConfigModal } from "./components/ServerConfigModal";
import { useSubmissionPolling } from "./hooks/useSubmissionPolling";
import { ProblemDetailScreen } from "./screens/ProblemDetailScreen";
import { ProblemListScreen } from "./screens/ProblemListScreen";
import { ResultsViewerScreen } from "./screens/ResultsViewerScreen";
import {
  fetchPublishedProblems,
  fetchStudentSubmissions,
  loadMobileConfig,
} from "./services/api";

export default function App() {
  const [activeTab, setActiveTab] = useState("problems"); // 'problems' | 'results'
  const [selectedProblemIndex, setSelectedProblemIndex] = useState(null);
  const [resultsFilterProblemId, setResultsFilterProblemId] = useState(null);

  const [problems, setProblems] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [serverUrl, setServerUrl] = useState("");
  const [studentId, setStudentId] = useState("stud_1");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");
    try {
      const [probs, subs] = await Promise.all([
        fetchPublishedProblems(),
        fetchStudentSubmissions(),
      ]);
      setProblems(probs);
      setSubmissions(subs);
    } catch (err) {
      setError(err.message || "Could not connect to backend server.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const cfg = await loadMobileConfig();
      setServerUrl(cfg.serverUrl);
      setStudentId(cfg.studentId);
      await loadAll(false);
    })();
  }, [loadAll]);

  const handlePolledUpdate = useCallback(
    (statusPayload) => {
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === statusPayload.id
            ? {
                ...s,
                verdict: statusPayload.verdict,
                passed_count: statusPayload.passed_count,
                total_count: statusPayload.total_count,
                execution_time_ms: statusPayload.execution_time_ms,
                error_message: statusPayload.error_message,
                summary_message: statusPayload.summary_message,
                test_results: statusPayload.test_results,
              }
            : s
        )
      );
      if (statusPayload.is_final) {
        // Refresh problem solved badges when a submission finishes
        fetchPublishedProblems()
          .then((probs) => setProblems(probs))
          .catch(() => {});
      }
    },
    []
  );

  const isPolling = useSubmissionPolling(submissions, handlePolledUpdate);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />

      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brandTitle}>CodeJudge Companion</Text>
          <Text style={styles.brandSub} numberOfLines={1}>
            {serverUrl || "Configure server"}
          </Text>
        </View>
        <Pressable
          style={styles.settingsBtn}
          onPress={() => setSettingsOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open server settings"
        >
          <Text style={styles.settingsBtnText}>Server</Text>
        </Pressable>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {selectedProblemIndex !== null && activeTab === "problems" ? (
          <ProblemDetailScreen
            problems={problems}
            initialIndex={selectedProblemIndex}
            submissions={submissions}
            onBack={() => setSelectedProblemIndex(null)}
            onOpenResults={(pid) => {
              setResultsFilterProblemId(pid);
              setSelectedProblemIndex(null);
              setActiveTab("results");
            }}
          />
        ) : activeTab === "problems" ? (
          <ProblemListScreen
            problems={problems}
            loading={loading}
            refreshing={refreshing}
            error={error}
            onRefresh={() => loadAll(true)}
            onSelectProblem={(idx) => setSelectedProblemIndex(idx)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <ResultsViewerScreen
            submissions={submissions}
            loading={loading}
            refreshing={refreshing}
            isPolling={isPolling}
            filterProblemId={resultsFilterProblemId}
            onClearFilter={() => setResultsFilterProblemId(null)}
            onRefresh={() => loadAll(true)}
          />
        )}
      </View>

      {/* Bottom Tab Navigation (Large Touch Targets >= 48dp) */}
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabItem, activeTab === "problems" && styles.tabItemActive]}
          onPress={() => {
            setActiveTab("problems");
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "problems" }}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === "problems" && styles.tabLabelActive,
            ]}
          >
            Problems ({problems.length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabItem, activeTab === "results" && styles.tabItemActive]}
          onPress={() => {
            setSelectedProblemIndex(null);
            setActiveTab("results");
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "results" }}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === "results" && styles.tabLabelActive,
            ]}
          >
            Results ({submissions.length})
          </Text>
        </Pressable>
      </View>

      <ServerConfigModal
        visible={settingsOpen}
        currentUrl={serverUrl}
        currentStudentId={studentId}
        onClose={() => setSettingsOpen(false)}
        onSaved={(newUrl, newStud) => {
          setServerUrl(newUrl);
          setStudentId(newStud);
          setSettingsOpen(false);
          setSelectedProblemIndex(null);
          loadAll(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  brandSub: {
    fontSize: 12,
    color: "#64748B",
    maxWidth: 230,
  },
  settingsBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  settingsBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
  },
  content: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  tabItem: {
    flex: 1,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: 2,
    borderTopColor: "transparent",
  },
  tabItemActive: {
    borderTopColor: "#0284C7",
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
  },
  tabLabelActive: {
    color: "#0284C7",
    fontWeight: "700",
  },
});
