import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { useFocusEffect } from "@react-navigation/native";
import EventCard from "../components/EventCard";
import {
  getEvents,
  getParticipantCount,
  getParticipants,
  joinEvent,
  leaveEvent,
  startConversation,
} from "../services/api";
import { clearSession, getSession } from "../services/session";
import { io } from "socket.io-client";
import { API_BASE_URL } from "../config";
import { Image } from "react-native";
import AppIcon from "../../assets/icon.png";

let MapView;
let Marker;
if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
}

const Notifications = Platform.OS === "web" ? null : require("expo-notifications");

const ensureLeafletCss = () => {
  if (Platform.OS !== "web") return;
  if (typeof document === "undefined") return;
  if (document.getElementById("leaflet-css")) return;
  const link = document.createElement("link");
  link.id = "leaflet-css";
  link.rel = "stylesheet";
  link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
  document.head.appendChild(link);
};

function WebMap({ lat, lng, onPress }) {
  const MapContainer = require("react-leaflet").MapContainer;
  const TileLayer = require("react-leaflet").TileLayer;
  const Marker = require("react-leaflet").Marker;
  return (
    <View style={styles.webMapBox}>
      <MapContainer
        center={[lat, lng]}
        zoom={17}
        style={{ width: "100%", height: "100%" }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lng]} />
      </MapContainer>
      <TouchableOpacity style={styles.mapClickOverlay} onPress={onPress} activeOpacity={0.95}>
        <View />
      </TouchableOpacity>
      <TouchableOpacity style={styles.mapActionOverlay} onPress={onPress}>
        <Text style={styles.mapActionOverlayText}>Google Maps'te Ac</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function HomeScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(900, width - 32);
  const isWide = width >= 900;
  const gridColumns = width >= 1100 ? 2 : 1;
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [counts, setCounts] = useState({});
  const [notice, setNotice] = useState("");
  const [joinedMap, setJoinedMap] = useState({});
  const [reminderMap, setReminderMap] = useState({});
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [participantsList, setParticipantsList] = useState([]);
  const [participantsTitle, setParticipantsTitle] = useState("");
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [leaveEventTarget, setLeaveEventTarget] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailEvent, setDetailEvent] = useState(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [rangeStage, setRangeStage] = useState("start");

  const formatDate = (date) => {
    if (!date) return "";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const onSelectDate = (day) => {
    const date = day?.dateString;
    if (!date) return;

    if (rangeStage === "start") {
      setDateFrom(date);
      setDateTo("");
      setRangeStage("end");
      return;
    }

    if (rangeStage === "end") {
      if (dateFrom && date < dateFrom) {
        setDateFrom(date);
        setDateTo("");
        setRangeStage("end");
      } else {
        setDateTo(date);
        setRangeStage("start");
        setCalendarOpen(false);
      }
    }
  };

  const getMarkedDates = () => {
    if (!dateFrom) return {};

    const marks = {};
    if (dateFrom) {
      marks[dateFrom] = { startingDay: true, color: "#38bdf8", textColor: "#0b1224" };
    }
    if (dateTo) {
      marks[dateTo] = { endingDay: true, color: "#38bdf8", textColor: "#0b1224" };
    }
    if (dateFrom && dateTo) {
      let cur = new Date(dateFrom);
      const end = new Date(dateTo);
      while (cur <= end) {
        const key = formatDate(cur);
        if (!marks[key]) {
          marks[key] = { color: "rgba(56, 189, 248, 0.25)", textColor: "#e2e8f0" };
        }
        cur.setDate(cur.getDate() + 1);
      }
    }
    return marks;
  };

  const fetchEvents = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getEvents();
      setEvents(Array.isArray(data) ? data : []);
      const countPairs = await Promise.all(
        (Array.isArray(data) ? data : []).map(async (ev) => [ev._id, await getParticipantCount(ev._id)])
      );
      const map = {};
      countPairs.forEach(([id, count]) => {
        if (id) map[id] = count;
      });
      setCounts(map);
    } catch (err) {
      setError(err.message || "Bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchEvents();
    }, [])
  );

  useEffect(() => {
    const socket = io(API_BASE_URL, { transports: ["websocket"] });
    socket.on("event:created", fetchEvents);
    socket.on("event:joined", ({ eventId }) => {
      if (eventId) {
        getParticipantCount(eventId).then((count) =>
          setCounts((prev) => ({ ...prev, [eventId]: count }))
        );
      }
    });
    socket.on("event:left", ({ eventId }) => {
      if (eventId) {
        getParticipantCount(eventId).then((count) =>
          setCounts((prev) => ({ ...prev, [eventId]: count }))
        );
      }
    });

    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    ensureLeafletCss();
    if (Platform.OS === "android" && Notifications) {
      Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
  }, []);

  const notify = (message) => {
    setNotice(message);
  };

  const scheduleReminderWeb = (event, minutes) => {
    if (!("Notification" in window)) {
      notify("Tarayıcı bildirimleri desteklemiyor.");
      return;
    }
    const eventDate = event?.date ? new Date(event.date) : null;
    if (!eventDate || Number.isNaN(eventDate)) {
      notify("Etkinlik tarihi yok.");
      return;
    }

    const triggerTime = new Date(eventDate.getTime() - minutes * 60 * 1000);
    if (triggerTime.getTime() <= Date.now()) {
      notify("Bu etkinlik için seçilen hatırlatma zamanı geçti.");
      return;
    }

    const locationText = event?.locationName || event?.location || "-";
    const delay = triggerTime.getTime() - Date.now();
    const timeoutId = setTimeout(() => {
      new Notification("Etkinlik Yaklaşıyor", {
        body: `${event?.title || "Etkinlik"} - ${locationText}`,
      });
    }, delay);
    return timeoutId;
  };

  const scheduleReminderNative = async (event, minutes) => {
    const eventDate = event?.date ? new Date(event.date) : null;
    if (!eventDate || Number.isNaN(eventDate)) {
      notify("Etkinlik tarihi yok.");
      return;
    }

    const triggerTime = new Date(eventDate.getTime() - minutes * 60 * 1000);
    if (triggerTime.getTime() <= Date.now()) {
      notify("Bu etkinlik için seçilen hatırlatma zamanı geçti.");
      return;
    }

    const locationText = event?.locationName || event?.location || "-";
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Etkinlik Yaklaşıyor",
        body: `${event?.title || "Etkinlik"} - ${locationText}`,
      },
      trigger: triggerTime,
    });
    return id;
  };

  const handleRemind = async (event) => {
    const reminderMinutes = [1440, 720, 60, 10];
    const label = "Hatırlatmalar kuruldu: 1 gün, 12 saat, 1 saat, 10 dk.";
    const eventId = event?._id;
    if (!eventId) return;

    if (reminderMap[eventId]) {
      const entry = reminderMap[eventId];
      if (Platform.OS === "web") {
        (entry?.webTimeouts || []).forEach((id) => clearTimeout(id));
      } else if (Notifications) {
        await Promise.all(
          (entry?.nativeIds || []).map((id) => Notifications.cancelScheduledNotificationAsync(id))
        );
      }
      setReminderMap((prev) => {
        const next = { ...prev };
        delete next[eventId];
        return next;
      });
      notify("Hatırlatma kapatıldı.");
      return;
    }

    if (Platform.OS === "web") {
      if (!("Notification" in window)) {
        notify("Tarayıcı bildirimleri desteklemiyor.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        Alert.alert("İzin Gerekli", "Bildirim izni verilmedi.");
        return;
      }
      const webTimeouts = reminderMinutes.map((m) => scheduleReminderWeb(event, m)).filter(Boolean);
      setReminderMap((prev) => ({ ...prev, [eventId]: { webTimeouts } }));
      notify(label);
      return;
    }

    if (!Notifications) {
      notify("Bildirimler desteklenmiyor.");
      return;
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("İzin Gerekli", "Bildirim izni verilmedi.");
      return;
    }
    const nativeIds = (await Promise.all(reminderMinutes.map((m) => scheduleReminderNative(event, m)))).filter(
      Boolean
    );
    setReminderMap((prev) => ({ ...prev, [eventId]: { nativeIds } }));
    notify(label);
  };

  const handleJoinToggle = async (event, joined) => {
    try {
      const session = getSession();
      const email = session?.email;
      const name = session?.name;
      const userId = session?.userId;
      if (!email) {
        notify("Katılmak için önce giriş yapmalısın.");
        return;
      }
      if (joined) {
        setLeaveEventTarget({ event, email });
        setLeaveConfirmOpen(true);
      } else {
        await joinEvent(event._id, { email, name });
        const count = await getParticipantCount(event._id);
        setCounts((prev) => ({ ...prev, [event._id]: count }));
        setJoinedMap((prev) => ({ ...prev, [event._id]: true }));
        notify("Etkinliğe katıldın.");
      }
    } catch (err) {
      notify(err.message || "Katılım başarısız.");
    }
  };

  const confirmLeave = async () => {
    if (!leaveEventTarget) return;
    try {
      await leaveEvent(leaveEventTarget.event._id, { email: leaveEventTarget.email });
      const count = await getParticipantCount(leaveEventTarget.event._id);
      setCounts((prev) => ({ ...prev, [leaveEventTarget.event._id]: count }));
      setJoinedMap((prev) => ({ ...prev, [leaveEventTarget.event._id]: false }));
      notify("Katılım iptal edildi.");
    } catch (err) {
      notify(err.message || "Katılım iptal edilemedi.");
    } finally {
      setLeaveConfirmOpen(false);
      setLeaveEventTarget(null);
    }
  };

  const handleShowParticipants = async (event) => {
    try {
      const session = getSession();
      const userId = session?.userId;
      if (!userId) {
        notify("Katılımcıları görmek için giriş yapmalısın.");
        return;
      }
      setParticipantsTitle(event?.title || "Katılımcılar");
      const list = await getParticipants(event._id);
      setParticipantsList(list);
      setParticipantsOpen(true);
    } catch (err) {
      notify(err.message || "Katılımcılar yüklenemedi.");
    }
  };

  const handleOpenDetail = (event) => {
    setDetailEvent(event);
    setDetailOpen(true);
  };

  const handleMessage = async () => {
    const event = detailEvent;
    const userId = getSession()?.userId;
    if (!userId) {
      notify("Mesaj için giriş yapmalısın.");
      return;
    }
    if (!event?._id || !event?.createdBy) return;
    if (String(event.createdBy) === String(userId)) {
      notify("Kendi etkinliğin için mesaj gönderemezsin.");
      return;
    }
    try {
      const res = await startConversation(event._id);
      const conv = res?.data;
      if (conv?._id) {
        setDetailOpen(false);
        navigation.navigate("Chat", {
          conversationId: conv._id,
          eventTitle: event?.title || "Mesajlaşma",
        });
      }
    } catch (err) {
      notify(err.message || "Mesaj başlatılamadı.");
    }
  };

  const parseCoord = (value) => {
    if (value == null) return null;
    const raw = String(value).trim().replace(",", ".");
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  };

  const openDirections = (lat, lng) => {
    const latNum = parseCoord(lat);
    const lngNum = parseCoord(lng);
    if (latNum == null || lngNum == null) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${latNum},${lngNum}`;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    Linking.openURL(url);
  };

  const getStaticMapUrl = (lat, lng, zoom = 16) =>
    `https://staticmap.openstreetmap.de/staticmap.php?center=${lat},${lng}&zoom=${zoom}&size=600x300&markers=${lat},${lng},red-pushpin`;

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cat = selectedCategory.trim().toLowerCase();
    const fromText = dateFrom.trim();
    const toText = dateTo.trim();

    return events.filter((event) => {
      const title = (event?.title || "").toLowerCase();
      const description = (event?.description || "").toLowerCase();
      const category = (event?.category || "").toLowerCase();
      const eventStart = event?.date ? new Date(event.date) : null;
      const eventEnd = event?.endDate ? new Date(event.endDate) : eventStart;

      if (q && !title.includes(q) && !description.includes(q)) {
        return false;
      }

      if (cat && category !== cat) {
        return false;
      }

      if ((fromText || toText) && (!eventStart || Number.isNaN(eventStart))) return false;

      if (fromText) {
        const [y, m, d] = fromText.split("-").map((v) => Number(v));
        if (!y || !m || !d) return false;
        const fromDate = new Date(y, m - 1, d);
        if (eventEnd && eventEnd < fromDate) return false;
      }

      if (toText) {
        const [y, m, d] = toText.split("-").map((v) => Number(v));
        if (!y || !m || !d) return false;
        const toDate = new Date(y, m - 1, d, 23, 59, 59, 999);
        if (eventStart && eventStart > toDate) return false;
      }

      return true;
    });
  }, [events, searchQuery, selectedCategory, dateFrom, dateTo]);

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <View style={styles.container}>
      <View style={styles.backdrop} />
      <View style={styles.backdropAccent} />

      <View style={[styles.content, { width: contentWidth }]}>
        <View style={styles.heroRow}>
          <View style={styles.brandRow}>
            <Image source={AppIcon} style={styles.brandIcon} />
            <View>
              <Text style={styles.header}>Kampüs Etkinlik Radarı</Text>
              <Text style={styles.subheader}>Kampüsündeki etkinlikleri hızlıca keşfet.</Text>
            </View>
          </View>
          <View style={styles.profileMenuWrap}>
            <TouchableOpacity
              style={styles.profileMenuButton}
              onPress={() => setProfileMenuOpen((prev) => !prev)}
            >
              {getSession()?.avatar ? (
                <Image source={{ uri: getSession().avatar }} style={styles.profileMenuAvatar} />
              ) : (
                <Image source={AppIcon} style={styles.profileMenuAvatar} />
              )}
            </TouchableOpacity>
            {profileMenuOpen ? (
              <View style={styles.profileMenu}>
                <TouchableOpacity
                  style={styles.profileMenuItem}
                  onPress={() => {
                    setProfileMenuOpen(false);
                    navigation.navigate("Profile");
                  }}
                >
                  <Text style={styles.profileMenuItemText}>Profil</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.profileMenuItem}
                  onPress={() => {
                    setProfileMenuOpen(false);
                    navigation.navigate("Messages");
                  }}
                >
                  <Text style={styles.profileMenuItemText}>Mesajlar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.profileMenuItem}
                  onPress={async () => {
                    setProfileMenuOpen(false);
                    await clearSession();
                    navigation.replace("Login");
                  }}
                >
                  <Text style={styles.profileMenuItemText}>Cikis Yap</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.filterBar}>
          <View style={styles.filterHeader}>
            <Text style={styles.filterTitle}>Filtreler</Text>
            <Text style={styles.filterHint}>Arama · Kategori · Tarih</Text>
          </View>

          <Text style={styles.sectionLabel}>Arama</Text>
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Başlık veya açıklama"
              placeholderTextColor="rgba(226, 232, 240, 0.55)"
            />
          </View>

          <Text style={styles.sectionLabel}>Kategori</Text>
          <View style={styles.categoryRow}>
            {["Workshop", "Konser", "Kariyer", "Spor"].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryButton, active && styles.categoryButtonActive]}
                  onPress={() => setSelectedCategory(active ? "" : cat)}
                >
                  <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{cat}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Tarih Aralığı</Text>
          <View style={styles.datePickerRow}>
            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => {
                setRangeStage("start");
                setCalendarOpen(true);
              }}
            >
              <Text style={styles.datePickerLabel}>Başlangıç</Text>
              <Text style={styles.datePickerValue}>{dateFrom || "Seç"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => {
                setRangeStage("end");
                setCalendarOpen(true);
              }}
            >
              <Text style={styles.datePickerLabel}>Bitiş</Text>
              <Text style={styles.datePickerValue}>{dateTo || "Seç"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dateClear}
              onPress={() => {
                setDateFrom("");
                setDateTo("");
                setRangeStage("start");
              }}
            >
              <Text style={styles.dateClearText}>Temizle</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterFooter}>
            <TouchableOpacity style={styles.ghostButton} onPress={clearFilters}>
              <Text style={styles.ghostText}>Filtreleri Temizle</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => {
              setDateFrom("");
              setDateTo("");
              setRangeStage("start");
            }}>
              <Text style={styles.secondaryText}>Tarihi Temizle</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryButton} onPress={fetchEvents}>
              <Text style={styles.primaryText}>Yenile</Text>
            </TouchableOpacity>
          </View>

          <Modal visible={calendarOpen} transparent animationType="fade">
            <View style={styles.modalOverlay}>
              <View style={styles.calendarCard}>
                <Text style={styles.calendarTitle}>
                  {rangeStage === "start" ? "Başlangıç Tarihi" : "Bitiş Tarihi"}
                </Text>
                <Calendar
                  onDayPress={onSelectDate}
                  markingType="period"
                  markedDates={getMarkedDates()}
                  theme={{
                    calendarBackground: "#0b1224",
                    dayTextColor: "#e2e8f0",
                    monthTextColor: "#f8fafc",
                    textSectionTitleColor: "#94a3b8",
                    arrowColor: "#38bdf8",
                    selectedDayBackgroundColor: "#38bdf8",
                    selectedDayTextColor: "#0b1224",
                    todayTextColor: "#38bdf8",
                  }}
                />
                <TouchableOpacity
                  style={styles.modalClose}
                  onPress={() => {
                    setCalendarOpen(false);
                    setRangeStage("start");
                  }}
                >
                  <Text style={styles.modalCloseText}>Kapat</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

        </View>

        {loading && <ActivityIndicator size="large" color="#1f6feb" />}
      {notice ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{notice}</Text>
          <TouchableOpacity style={styles.toastClose} onPress={() => setNotice("")}>
            <Text style={styles.toastCloseText}>Kapat</Text>
          </TouchableOpacity>
        </View>
      ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!loading && !error && (
          <FlatList
            data={filteredEvents}
            keyExtractor={(item) => item._id?.toString() || item.title}
            key={`grid-${gridColumns}`}
            numColumns={gridColumns}
            columnWrapperStyle={gridColumns > 1 ? styles.columnRow : null}
            renderItem={({ item }) => (
              <EventCard
                event={item}
                onRemind={handleRemind}
                onJoinToggle={handleJoinToggle}
                participantCount={counts[item._id]}
                joined={!!joinedMap[item._id]}
                reminderActive={!!reminderMap[item._id]}
                isOwner={getSession()?.userId && String(item.createdBy) === String(getSession().userId)}
                onShowParticipants={handleShowParticipants}
                onOpenDetail={handleOpenDetail}
                gridColumns={gridColumns}
              />
            )}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Henüz etkinlik yok</Text>
                <Text style={styles.emptyText}>
                  Filtreleri temizleyip tekrar dene veya ilk etkinliği ekle.
                </Text>
              </View>
            }
          />
        )}

        <Modal visible={participantsOpen} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{participantsTitle}</Text>
            {participantsList.length === 0 ? (
              <Text style={styles.modalEmpty}>Henüz katılımcı yok.</Text>
            ) : (
              participantsList.map((p, idx) => (
                <Text key={`${p.email || p.user || idx}`} style={styles.modalItem}>
                  {p.name || p.email || "Kullanıcı"}
                </Text>
              ))
            )}
            <TouchableOpacity style={styles.modalClose} onPress={() => setParticipantsOpen(false)}>
              <Text style={styles.modalCloseText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

        <Modal visible={leaveConfirmOpen} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Text style={styles.confirmIconText}>!</Text>
            </View>
            <Text style={styles.confirmTitle}>Katılımı İptal Et</Text>
            <Text style={styles.confirmText}>
              Bu etkinlikten ayrılmak istediğine emin misin?
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity style={styles.confirmCancel} onPress={() => setLeaveConfirmOpen(false)}>
                <Text style={styles.confirmCancelText}>Vazgeç</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmDanger} onPress={confirmLeave}>
                <Text style={styles.confirmDangerText}>Evet, Ayrıl</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

        <Modal visible={detailOpen} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>{detailEvent?.title || "Etkinlik"}</Text>
            <Text style={styles.detailMeta}>Kategori: {detailEvent?.category || "-"}</Text>
            <Text style={styles.detailMeta}>
              Tarih: {detailEvent?.date ? new Date(detailEvent.date).toLocaleString() : "-"}
              {detailEvent?.endDate ? ` • ${new Date(detailEvent.endDate).toLocaleString()}` : ""}
            </Text>
            <Text style={styles.detailMeta}>
              Konum: {detailEvent?.locationName || detailEvent?.location || "Bilinmiyor"}
            </Text>
            {(() => {
              const latNum = parseCoord(detailEvent?.latitude);
              const lngNum = parseCoord(detailEvent?.longitude);
              if (latNum == null || lngNum == null) return null;
              return Platform.OS === "web" ? (
                <WebMap lat={latNum} lng={lngNum} onPress={() => openDirections(latNum, lngNum)} />
              ) : (
                <View style={styles.mapBox}>
                  <MapView
                    style={styles.map}
                    initialRegion={{
                      latitude: latNum,
                      longitude: lngNum,
                      latitudeDelta: 0.01,
                      longitudeDelta: 0.01,
                    }}
                    pointerEvents="none"
                  >
                    <Marker
                      coordinate={{
                        latitude: latNum,
                        longitude: lngNum,
                      }}
                    />
                  </MapView>
                  <TouchableOpacity
                    style={styles.mapActionOverlay}
                    onPress={() => openDirections(latNum, lngNum)}
                  >
                    <Text style={styles.mapActionOverlayText}>Yol Tarifi Al</Text>
                  </TouchableOpacity>
                </View>
              );
            })()}
            <View style={styles.detailSection}>
              <Text style={styles.detailSectionTitle}>Açıklama</Text>
              <Text style={styles.detailText}>{detailEvent?.description || "-"}</Text>
            </View>
            {detailEvent?.createdBy &&
            String(detailEvent.createdBy) !== String(getSession()?.userId) ? (
              <TouchableOpacity style={styles.messageButton} onPress={handleMessage}>
                <Text style={styles.messageButtonText}>Organizatöre Mesaj Gönder</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={styles.modalClose} onPress={() => setDetailOpen(false)}>
              <Text style={styles.modalCloseText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
        </Modal>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
    alignItems: "center",
    paddingTop: 24,
    paddingBottom: 16,
  },
  backdrop: {
    position: "absolute",
    top: -120,
    right: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(59, 130, 246, 0.2)",
  },
  backdropAccent: {
    position: "absolute",
    bottom: -160,
    left: -80,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(14, 116, 144, 0.2)",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  brandIcon: {
    width: 44,
    height: 44,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
    position: "relative",
    zIndex: 100,
  },
  header: {
    fontSize: 26,
    fontWeight: "800",
    color: "#f8fafc",
  },
  subheader: {
    color: "#cbd5f5",
    marginTop: 4,
    fontSize: 13,
  },
  profileMenuWrap: {
    position: "relative",
    zIndex: 200,
  },
  profileMenuButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.4)",
    backgroundColor: "#0f172a",
  },
  profileMenuAvatar: {
    width: "100%",
    height: "100%",
  },
  profileMenu: {
    position: "absolute",
    right: 0,
    top: 44,
    backgroundColor: "#0b1224",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    minWidth: 150,
    zIndex: 300,
    elevation: 10,
  },
  profileMenuItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  profileMenuItemText: {
    color: "#e2e8f0",
    fontWeight: "700",
  },

  filterBar: {
    backgroundColor: "#0b1224",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  filterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  filterTitle: {
    color: "#f8fafc",
    fontWeight: "800",
    fontSize: 16,
  },
  filterHint: {
    color: "#94a3b8",
    fontSize: 12,
  },
  sectionLabel: {
    color: "#94a3b8",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: "#e2e8f0",
    paddingVertical: 6,
  },
  input: {
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    color: "#e2e8f0",
  },
  inputCompact: {
    flex: 1,
    marginBottom: 0,
  },
  filterRow: {
    gap: 10,
  },
  datePickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 10,
    alignItems: "center",
  },
  datePickerButton: {
    flexGrow: 1,
    minWidth: 140,
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  datePickerLabel: {
    color: "#94a3b8",
    fontSize: 11,
    marginBottom: 4,
  },
  datePickerValue: {
    color: "#e2e8f0",
    fontWeight: "700",
    fontSize: 13,
  },
  dateClear: {
    alignSelf: "center",
    backgroundColor: "rgba(148, 163, 184, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  dateClearText: {
    color: "#e2e8f0",
    fontWeight: "700",
    fontSize: 12,
  },
  filterRowWide: {
    flexDirection: "row",
    alignItems: "center",
  },
  categoryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  categoryButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
    backgroundColor: "rgba(15, 23, 42, 0.8)",
  },
  categoryButtonActive: {
    backgroundColor: "#22c55e",
    borderColor: "#22c55e",
  },
  categoryText: {
    fontSize: 12,
    color: "#e2e8f0",
    fontWeight: "600",
  },
  categoryTextActive: {
    color: "#0b1224",
  },
  filterFooter: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.2)",
    flexDirection: "row",
    gap: 10,
    justifyContent: "flex-end",
    flexWrap: "wrap",
  },
  primaryButton: {
    backgroundColor: "#38bdf8",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryText: {
    color: "#0b1224",
    fontWeight: "800",
  },
  secondaryButton: {
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  secondaryText: {
    color: "#e2e8f0",
    fontWeight: "700",
  },
  ghostButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  ghostText: {
    color: "#94a3b8",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  button: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "600",
  },
  clearButton: {
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  clearText: {
    color: "#e2e8f0",
    fontWeight: "600",
  },
  list: {
    paddingBottom: 32,
  },
  columnRow: {
    gap: 14,
    justifyContent: "space-between",
  },
  error: {
    color: "#f87171",
    marginTop: 6,
    marginBottom: 8,
  },
  toast: {
    position: "absolute",
    top: 80,
    alignSelf: "center",
    backgroundColor: "#111827",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  toastText: {
    color: "#fff",
    fontWeight: "600",
  },
  toastClose: {
    backgroundColor: "#1f2937",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  toastCloseText: {
    color: "#e5e7eb",
    fontWeight: "600",
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
  },
  calendarCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#0b1224",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  calendarTitle: {
    color: "#f8fafc",
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 10,
  },
  modalItem: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  modalEmpty: {
    color: "#6b7280",
    marginBottom: 10,
  },
  modalClose: {
    marginTop: 12,
    backgroundColor: "#111827",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  modalCloseText: {
    color: "#fff",
    fontWeight: "700",
  },
  detailCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 6,
  },
  detailMeta: {
    color: "#475569",
    marginBottom: 4,
  },
  detailSection: {
    marginTop: 10,
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 10,
  },
  detailSectionTitle: {
    fontWeight: "700",
    marginBottom: 6,
  },
  detailText: {
    color: "#334155",
  },
  messageButton: {
    marginTop: 12,
    backgroundColor: "#38bdf8",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  messageButtonText: {
    color: "#0b1224",
    fontWeight: "800",
  },
  mapBox: {
    marginTop: 10,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    height: 220,
  },
  map: {
    width: "100%",
    height: "100%",
  },
  mapActionOverlay: {
    position: "absolute",
    bottom: 10,
    right: 10,
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.4)",
    zIndex: 6,
  },
  mapActionOverlayText: {
    color: "#f8fafc",
    fontWeight: "700",
    fontSize: 12,
  },
  webMapBox: {
    marginTop: 10,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    height: 220,
  },
  mapClickOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 5,
    backgroundColor: "transparent",
  },
  webMapImage: {
    width: "100%",
    height: 160,
  },
  mapLink: {
    color: "#1d4ed8",
    textDecorationLine: "underline",
  },
  confirmCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#0b1224",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  confirmIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(248, 113, 113, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  confirmIconText: {
    color: "#f87171",
    fontWeight: "800",
    fontSize: 20,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
    color: "#f8fafc",
  },
  confirmText: {
    color: "#cbd5f5",
    textAlign: "center",
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    width: "100%",
  },
  confirmCancel: {
    flex: 1,
    backgroundColor: "rgba(148, 163, 184, 0.2)",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  confirmCancelText: {
    color: "#e2e8f0",
    fontWeight: "700",
  },
  confirmDanger: {
    flex: 1,
    backgroundColor: "#f87171",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  confirmDangerText: {
    color: "#0b1224",
    fontWeight: "700",
  },
  emptyCard: {
    backgroundColor: "#0b1224",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 16,
    padding: 16,
    marginTop: 10,
  },
  emptyTitle: {
    color: "#f8fafc",
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 6,
  },
  emptyText: {
    color: "#94a3b8",
    fontSize: 13,
    lineHeight: 18,
  },
});
