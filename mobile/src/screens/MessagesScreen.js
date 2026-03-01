import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { getConversations } from "../services/api";
import { getSession } from "../services/session";
import { io } from "socket.io-client";
import { API_BASE_URL } from "../config";
import { useFocusEffect } from "@react-navigation/native";

export default function MessagesScreen({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getConversations();
      setItems(res?.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  useEffect(() => {
    const socket = io(API_BASE_URL, { transports: ["websocket"] });
    socket.on("message:new", () => load());
    return () => socket.disconnect();
  }, []);

  const renderItem = ({ item }) => {
    const last = item?.lastMessage;
    const title = item?.event?.title || "Etkinlik";
    const preview = last?.text || "Henüz mesaj yok.";
    const isMine = String(last?.sender?._id || last?.sender) === String(getSession()?.userId);
    const author = last?.sender?.name ? (isMine ? "Sen" : last.sender.name) : "";

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          navigation.navigate("Chat", {
            conversationId: item?._id,
            eventTitle: title,
          })
        }
      >
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.preview}>
          {author ? `${author}: ` : ""}
          {preview}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#38bdf8" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Mesaj yok</Text>
              <Text style={styles.emptyText}>Bir etkinlikte mesaj başlatınca burada görünür.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
    padding: 16,
  },
  list: {
    paddingBottom: 16,
  },
  card: {
    backgroundColor: "#0b1224",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  title: {
    color: "#f8fafc",
    fontWeight: "800",
    marginBottom: 6,
  },
  preview: {
    color: "#cbd5f5",
  },
  empty: {
    padding: 16,
    backgroundColor: "#0b1224",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  emptyTitle: {
    color: "#f8fafc",
    fontWeight: "700",
    marginBottom: 6,
  },
  emptyText: {
    color: "#94a3b8",
  },
});
