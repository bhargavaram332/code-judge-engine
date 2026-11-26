import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  saveServerUrl,
  saveStudentId,
  testServerConnection,
} from "../services/api";

const DEMO_STUDENTS = [
  { id: "stud_1", label: "Alex Rivera (Section A)" },
  { id: "stud_2", label: "Priya Nair (Section B)" },
];

export function ServerConfigModal({
  visible,
  currentUrl,
  currentStudentId,
  onClose,
  onSaved,
}) {
  const [urlInput, setUrlInput] = useState(currentUrl || "");
  const [studentId, setStudentId] = useState(currentStudentId || "stud_1");
  const [testing, setTesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusError, setStatusError] = useState(false);

  useEffect(() => {
    if (visible) {
      setUrlInput(currentUrl || "");
      setStudentId(currentStudentId || "stud_1");
      setStatusMessage("");
      setStatusError(false);
    }
  }, [visible, currentUrl, currentStudentId]);

  async function handleTest() {
    setTesting(true);
    setStatusMessage("");
    setStatusError(false);
    try {
      const res = await testServerConnection(urlInput);
      setStatusMessage(`Connected to ${res.service || "CodeJudge Engine"}`);
      setStatusError(false);
    } catch (err) {
      setStatusMessage(`Connection failed: ${err.message}`);
      setStatusError(true);
    } finally {
      setTesting(false);
    }
  }

  async function handleSave() {
    const savedUrl = await saveServerUrl(urlInput);
    const savedStud = await saveStudentId(studentId);
    onSaved(savedUrl, savedStud);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView>
            <Text style={styles.title}>Backend Server &amp; Student Settings</Text>
            <Text style={styles.subtitle}>
              Enter the Python backend LAN URL on your Wi-Fi network (for example,
              http://192.168.1.42:8000).
            </Text>

            <Text style={styles.label}>Server URL</Text>
            <TextInput
              style={styles.input}
              value={urlInput}
              onChangeText={setUrlInput}
              placeholder="http://192.168.1.42:8000"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />

            <Pressable
              style={styles.testButton}
              onPress={handleTest}
              disabled={testing}
              accessibilityRole="button"
            >
              {testing ? (
                <ActivityIndicator size="small" color="#0284C7" />
              ) : (
                <Text style={styles.testButtonText}>Test Connection</Text>
              )}
            </Pressable>

            {statusMessage ? (
              <Text
                style={[
                  styles.statusText,
                  { color: statusError ? "#B91C1C" : "#047857" },
                ]}
              >
                {statusMessage}
              </Text>
            ) : null}

            <Text style={[styles.label, { marginTop: 18 }]}>Demo Student Account</Text>
            <View style={styles.studentList}>
              {DEMO_STUDENTS.map((s) => {
                const selected = studentId === s.id;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setStudentId(s.id)}
                    style={[
                      styles.studentOption,
                      selected && styles.studentOptionActive,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.studentOptionText,
                        selected && styles.studentOptionTextActive,
                      ]}
                    >
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.tipBox}>
              <Text style={styles.tipTitle}>LAN Setup Tip</Text>
              <Text style={styles.tipBody}>
                Start the backend with "python backend/server.py --host 0.0.0.0 --port 8000"
                and connect your phone to the same Wi-Fi network.
              </Text>
            </View>

            <View style={styles.actions}>
              <Pressable style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save &amp; Reload</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: "88%",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 16,
    lineHeight: 19,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  testButton: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  testButtonText: {
    color: "#0284C7",
    fontWeight: "600",
    fontSize: 14,
  },
  statusText: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: "600",
  },
  studentList: {
    gap: 8,
  },
  studentOption: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  studentOptionActive: {
    borderColor: "#0284C7",
    backgroundColor: "#EFF6FF",
  },
  studentOptionText: {
    fontSize: 14,
    color: "#334155",
    fontWeight: "500",
  },
  studentOptionTextActive: {
    color: "#0369A1",
    fontWeight: "700",
  },
  tipBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
  },
  tipTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 3,
  },
  tipBody: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 17,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
    marginBottom: 8,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    color: "#334155",
    fontWeight: "600",
    fontSize: 15,
  },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
});
