import { StyleSheet, Text, TouchableOpacity, View, Pressable } from "react-native";

export default function EventCard({
  event,
  onRemind,
  onJoinToggle,
  participantCount,
  joined,
  reminderActive,
  onShowParticipants,
  isOwner,
  onOpenDetail,
  gridColumns = 1,
}) {
  const startDate = event?.date ? new Date(event.date) : null;
  const endDate = event?.endDate ? new Date(event.endDate) : null;
  const dateText = startDate ? startDate.toLocaleString() : "-";
  const endText = endDate ? endDate.toLocaleString() : "";
  const locationText = event?.locationName || event?.location || "-";

  return (
    <Pressable
      style={[styles.card, gridColumns > 1 && styles.cardGrid]}
      onPress={() => onOpenDetail?.(event)}
    >
      <View style={styles.badgeRow}>
        <View style={styles.categoryPill}>
          <Text style={styles.categoryPillText}>{event?.category || "Genel"}</Text>
        </View>
        <Text style={styles.participantText}>{participantCount ?? 0} katılımcı</Text>
      </View>

      <Text style={styles.title}>{event?.title || "Başlıksız"}</Text>
      <Text style={styles.meta}>
        Tarih: {dateText}
        {endText ? ` • ${endText}` : ""}
      </Text>
      <Text style={styles.meta}>Konum: {locationText}</Text>

      <Text style={styles.description} numberOfLines={2}>
        {event?.description || "-"}
      </Text>

      <View style={styles.actions}>
        <View style={styles.actionGroup}>
          <TouchableOpacity
            style={[styles.joinButton, joined && styles.joinedButton]}
            onPress={() => onJoinToggle?.(event, joined)}
          >
            <Text style={styles.joinButtonText}>{joined ? "Katıldın" : "Katıl"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.remindButton, reminderActive && styles.remindActive]}
            onPress={() => onRemind?.(event)}
          >
            <Text style={[styles.remindButtonText, reminderActive && styles.remindActiveText]}>
              {reminderActive ? "Hatırlatma Açık" : "Hatırlat"}
            </Text>
          </TouchableOpacity>
        </View>
        {isOwner ? (
          <TouchableOpacity style={styles.listButton} onPress={() => onShowParticipants?.(event)}>
            <Text style={styles.listButtonText}>Katılımcılar</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#0b1224",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  cardGrid: {
    flexBasis: "48%",
    maxWidth: "48%",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  categoryPill: {
    backgroundColor: "rgba(34, 197, 94, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.5)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryPillText: {
    color: "#86efac",
    fontSize: 11,
    fontWeight: "700",
  },
  participantText: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "600",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
    color: "#f8fafc",
  },
  meta: {
    fontSize: 13,
    color: "#cbd5f5",
    marginBottom: 2,
  },
  description: {
    fontSize: 13,
    color: "#e2e8f0",
    marginTop: 8,
    lineHeight: 18,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 12,
    flexWrap: "wrap",
  },
  actionGroup: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  joinButton: {
    backgroundColor: "#22c55e",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  joinedButton: {
    backgroundColor: "#16a34a",
  },
  joinButtonText: {
    color: "#0b1224",
    fontWeight: "700",
    fontSize: 12,
  },
  remindButton: {
    backgroundColor: "#1f2937",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  remindButtonText: {
    color: "#e2e8f0",
    fontWeight: "700",
    fontSize: 12,
  },
  remindActive: {
    backgroundColor: "#0ea5e9",
  },
  remindActiveText: {
    color: "#0b1224",
  },
  listButton: {
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  listButtonText: {
    color: "#e2e8f0",
    fontWeight: "700",
    fontSize: 12,
  },
});
