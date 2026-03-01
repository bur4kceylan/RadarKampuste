import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { startConversation } from "../services/api";
import { getSession } from "../services/session";

export default function EventDetailScreen({ route, navigation }) {
  const { event } = route.params || {};

  const startDate = event?.date ? new Date(event.date) : null;
  const endDate = event?.endDate ? new Date(event.endDate) : null;

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>← Geri</Text>
      </TouchableOpacity>

      <Text style={styles.title}>{event?.title || "Etkinlik"}</Text>
      <Text style={styles.meta}>Kategori: {event?.category || "-"}</Text>
      <Text style={styles.meta}>
        Tarih: {startDate ? startDate.toLocaleString() : "-"}
        {endDate ? ` • ${endDate.toLocaleString()}` : ""}
      </Text>
      <Text style={styles.meta}>Konum: {event?.locationName || event?.location || "-"}</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Açıklama</Text>
        <Text style={styles.description}>{event?.description || "-"}</Text>
      </View>

      {event?.createdBy &&
      String(event.createdBy) !== String(getSession()?.userId) ? (
        <TouchableOpacity
          style={styles.messageButton}
          onPress={async () => {
            const userId = getSession()?.userId;
            if (!userId) {
              Alert.alert("Hata", "Mesaj icin once giris yapmalisin.");
              return;
            }
            try {
              const res = await startConversation(event._id);
              const conv = res?.data;
              if (conv?._id) {
                navigation.navigate("Chat", {
                  conversationId: conv._id,
                  eventTitle: event?.title || "Mesajlasma",
                });
              }
            } catch (err) {
              Alert.alert("Hata", err?.message || "Mesaj baslatilamadi.");
            }
          }}
        >
          <Text style={styles.messageButtonText}>Organizatore Mesaj Gonder</Text>
        </TouchableOpacity>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#f6f7fb",
  },
  back: {
    marginBottom: 12,
  },
  backText: {
    color: "#1d4ed8",
    fontWeight: "600",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 6,
  },
  meta: {
    color: "#475569",
    marginBottom: 4,
  },
  section: {
    marginTop: 12,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
  },
  sectionTitle: {
    fontWeight: "700",
    marginBottom: 6,
  },
  description: {
    color: "#334155",
    lineHeight: 20,
  },
  messageButton: {
    marginTop: 14,
    backgroundColor: "#38bdf8",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  messageButtonText: {
    color: "#0b1224",
    fontWeight: "800",
  },
});
