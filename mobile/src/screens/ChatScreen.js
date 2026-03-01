import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { getMessages, sendMessage } from "../services/api";
import { useFocusEffect } from "@react-navigation/native";
import { getSession } from "../services/session";
import { io } from "socket.io-client";
import { API_BASE_URL } from "../config";

export default function ChatScreen({ route }) {
  const { conversationId, eventTitle } = route.params || {};
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const listRef = useRef(null);
  const session = getSession();

  const load = async ({ silent } = {}) => {
    if (!conversationId) return;
    if (!silent) setLoading(true);
    try {
      const res = await getMessages(conversationId);
      setMessages(res?.data || []);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [conversationId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [conversationId])
  );

  useEffect(() => {
    if (!conversationId) return;
    const id = setInterval(() => load({ silent: true }), 5000);
    return () => clearInterval(id);
  }, [conversationId]);

  useEffect(() => {
    const socket = io(API_BASE_URL, { transports: ["websocket"] });
    socket.on("message:new", ({ conversationId: cid, message }) => {
      if (cid === conversationId && message) {
        setMessages((prev) => [...prev, message]);
      }
    });
    return () => socket.disconnect();
  }, [conversationId]);

  const onSend = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setText("");
    const res = await sendMessage(conversationId, trimmed);
    const msg = res?.data;
    if (msg) setMessages((prev) => [...prev, msg]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{eventTitle || "Mesajlaşma"}</Text>
        <Text style={styles.subtitle}>Organizatör ile sohbet</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#38bdf8" />
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => {
            const isMine = String(item?.sender?._id || item?.sender) === String(session?.userId);
            return (
              <View style={[styles.bubble, isMine ? styles.mine : styles.their]}>
                <Text style={styles.bubbleText}>{item.text}</Text>
              </View>
            );
          }}
        />
      )}

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Mesaj yaz..."
          placeholderTextColor="rgba(226, 232, 240, 0.55)"
          value={text}
          onChangeText={setText}
        />
        <TouchableOpacity style={styles.sendButton} onPress={onSend}>
          <Text style={styles.sendText}>Gönder</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
    padding: 16,
  },
  header: {
    marginBottom: 10,
  },
  title: {
    color: "#f8fafc",
    fontWeight: "800",
    fontSize: 18,
  },
  subtitle: {
    color: "#94a3b8",
    marginTop: 4,
  },
  list: {
    paddingBottom: 16,
  },
  bubble: {
    maxWidth: "75%",
    padding: 10,
    borderRadius: 12,
    marginBottom: 8,
  },
  mine: {
    alignSelf: "flex-end",
    backgroundColor: "#38bdf8",
  },
  their: {
    alignSelf: "flex-start",
    backgroundColor: "#1f2937",
  },
  bubbleText: {
    color: "#0b1224",
    fontWeight: "600",
  },
  composer: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.2)",
    paddingTop: 10,
  },
  input: {
    flex: 1,
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#e2e8f0",
  },
  sendButton: {
    backgroundColor: "#38bdf8",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  sendText: {
    color: "#0b1224",
    fontWeight: "800",
  },
});
