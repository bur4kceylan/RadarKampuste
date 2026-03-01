import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { Calendar } from "react-native-calendars";
import * as Location from "expo-location";
import { createEvent } from "../services/api";
import { getSession, loadSession } from "../services/session";
import universities from "../data/universities.bitlis.json";
import { Linking } from "react-native";

let MapView;
let Marker;
let Polygon;
if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
  Polygon = maps.Polygon;
}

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

function WebMapPicker({ campus, latitude, longitude, onPick, onInvalid }) {
  const MapContainer = require("react-leaflet").MapContainer;
  const TileLayer = require("react-leaflet").TileLayer;
  const CircleMarker = require("react-leaflet").CircleMarker;
  const PolygonLayer = require("react-leaflet").Polygon;
  const useMapEvents = require("react-leaflet").useMapEvents;

  const bounds = campus?.boundary?.length ? boundsFromPolygon(campus.boundary) : null;
  const center = bounds
    ? { lat: (bounds[0][0] + bounds[1][0]) / 2, lng: (bounds[0][1] + bounds[1][1]) / 2 }
    : campus?.latitude && campus?.longitude
      ? { lat: campus.latitude, lng: campus.longitude }
      : { lat: 41.0082, lng: 28.9784 };

  const ClickHandler = () => {
    useMapEvents({
      click(e) {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;
        if (campus?.boundary?.length) {
          const ok = isPointInPolygon({ latitude: lat, longitude: lng }, campus.boundary);
          if (!ok) {
            onInvalid?.();
            return;
          }
        }
        onPick?.(lat, lng);
      },
    });
    return null;
  };

  return (
    <View style={styles.mapBox}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={15}
        bounds={bounds || undefined}
        maxBounds={bounds || undefined}
        maxBoundsViscosity={1.0}
        minZoom={14}
        maxZoom={19}
        style={{ width: "100%", height: 280 }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler />
        {campus?.boundary?.length ? (
          <PolygonLayer positions={campus.boundary.map(([lat, lng]) => [lat, lng])} />
        ) : null}
        {latitude && longitude ? (
          <CircleMarker
            center={[latitude, longitude]}
            radius={10}
            pathOptions={{
              color: "#38bdf8",
              weight: 2,
              fillColor: "#38bdf8",
              fillOpacity: 0.6,
            }}
          />
        ) : null}
      </MapContainer>
      <View style={styles.mapFooter}>
        <Text style={styles.mapFooterText}>
          {latitude && longitude
            ? `Secilen konum: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
            : "Haritadan konum sec"}
        </Text>
      </View>
    </View>
  );
}

const timeOptions = Array.from({ length: 48 }).map((_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, "0");
  const m = i % 2 === 0 ? "00" : "30";
  return `${h}:${m}`;
});

const combineDateTime = (date, time) => {
  if (!date || !time) return "";
  return `${date}T${time}:00`;
};

const isPointInPolygon = (point, polygon) => {
  if (!polygon || polygon.length < 3) return false;
  const { latitude, longitude } = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const yi = polygon[i][0];
    const xi = polygon[i][1];
    const yj = polygon[j][0];
    const xj = polygon[j][1];
    const intersect =
      yi > latitude !== yj > latitude &&
      longitude < ((xj - xi) * (latitude - yi)) / (yj - yi + 0.0) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};

const boundsFromPolygon = (polygon) => {
  if (!polygon || polygon.length === 0) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  polygon.forEach(([lat, lng]) => {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
  });
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
};

const getStaticMapUrl = (lat, lng, zoom = 16) =>
  `https://staticmap.openstreetmap.de/staticmap.php?center=${lat},${lng}&zoom=${zoom}&size=600x300&markers=${lat},${lng},red-pushpin`;

export default function AddEventScreen({ navigation }) {
  const mapRef = useRef(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [locationName, setLocationName] = useState("");
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [sessionData, setSessionData] = useState(getSession());

  const [dateMode, setDateMode] = useState("single");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [timeFrom, setTimeFrom] = useState("");
  const [timeTo, setTimeTo] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [rangeStage, setRangeStage] = useState("start");
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [timeStage, setTimeStage] = useState("start");

  useEffect(() => {
    loadSession().then((s) => setSessionData(s));
  }, []);

  useEffect(() => {
    ensureLeafletCss();
  }, []);

  const campus = useMemo(
    () => universities.find((u) => u.name === sessionData?.university),
    [sessionData]
  );

  const initialRegion = useMemo(() => {
    if (campus?.boundary?.length) {
      const bounds = boundsFromPolygon(campus.boundary);
      if (bounds) {
        const [min, max] = bounds;
        const latitude = (min[0] + max[0]) / 2;
        const longitude = (min[1] + max[1]) / 2;
        const latitudeDelta = Math.max(0.005, (max[0] - min[0]) * 1.4);
        const longitudeDelta = Math.max(0.005, (max[1] - min[1]) * 1.4);
        return { latitude, longitude, latitudeDelta, longitudeDelta };
      }
    }
    if (campus?.latitude && campus?.longitude) {
      return {
        latitude: campus.latitude,
        longitude: campus.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };
    }
    return {
      latitude: 41.0082,
      longitude: 28.9784,
      latitudeDelta: 0.06,
      longitudeDelta: 0.06,
    };
  }, [campus]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    if (!mapRef?.current || !campus?.boundary?.length) return;
    const coords = campus.boundary.map(([lat, lng]) => ({ latitude: lat, longitude: lng }));
    mapRef.current.fitToCoordinates(coords, {
      edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
      animated: false,
    });
  }, [campus, mapRef]);

  const onSelectDate = (day) => {
    const date = day?.dateString;
    if (!date) return;
    if (dateMode === "single") {
      setDateFrom(date);
      setDateTo("");
      setCalendarOpen(false);
      return;
    }

    if (rangeStage === "start") {
      setDateFrom(date);
      setDateTo("");
      setRangeStage("end");
    } else {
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
    if (dateMode === "single") {
      return { [dateFrom]: { selected: true, selectedColor: "#38bdf8" } };
    }
    const marks = {};
    marks[dateFrom] = { startingDay: true, color: "#38bdf8", textColor: "#0b1224" };
    if (dateTo) {
      marks[dateTo] = { endingDay: true, color: "#38bdf8", textColor: "#0b1224" };
    }
    if (dateFrom && dateTo) {
      let cur = new Date(dateFrom);
      const end = new Date(dateTo);
      while (cur <= end) {
        const key = cur.toISOString().slice(0, 10);
        if (!marks[key]) {
          marks[key] = { color: "rgba(56, 189, 248, 0.25)", textColor: "#e2e8f0" };
        }
        cur.setDate(cur.getDate() + 1);
      }
    }
    return marks;
  };

  const fillFromLocation = async () => {
    setLocating(true);
    setError("");
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("İzin Gerekli", "Konum izni verilmedi.");
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      if (!position?.coords) {
        Alert.alert("Hata", "Konum alınamadı.");
        return;
      }

      setLatitude(position.coords.latitude);
      setLongitude(position.coords.longitude);
    } catch {
      Alert.alert("Hata", "Konum alınamadı.");
    } finally {
      setLocating(false);
    }
  };

  const onSubmit = async () => {
    if (!title.trim()) {
      setError("Başlık zorunludur.");
      return;
    }

    if (!dateFrom || !timeFrom) {
      setError("Başlangıç tarih ve saat seçmelisin.");
      return;
    }

    if (campus?.boundary?.length && (latitude == null || longitude == null)) {
      setError("Kampus icinden konum secmelisin.");
      return;
    }

    if (campus?.boundary?.length && latitude !== null && longitude !== null) {
      const inside = isPointInPolygon(
        { latitude, longitude },
        campus.boundary
      );
      if (!inside) {
        setError("Lütfen kampüs sınırları içinde bir konum seç.");
        return;
      }
    }

    if (dateMode === "single") {
      if (!timeTo) {
        setError("Bitiş saati seçmelisin.");
        return;
      }
      const start = new Date(combineDateTime(dateFrom, timeFrom));
      const end = new Date(combineDateTime(dateFrom, timeTo));
      if (end < start) {
        setError("Bitiş saati başlangıçtan önce olamaz.");
        return;
      }
    }

    if (dateMode === "range") {
      if (!dateTo || !timeTo) {
        setError("Bitiş tarih ve saat seçmelisin.");
        return;
      }
      const start = new Date(combineDateTime(dateFrom, timeFrom));
      const end = new Date(combineDateTime(dateTo, timeTo));
      if (end < start) {
        setError("Bitiş tarihi başlangıçtan önce olamaz.");
        return;
      }
    }

    setLoading(true);
    setError("");
    try {
      const startDate = combineDateTime(dateFrom, timeFrom);
      const endDate =
        dateMode === "range"
          ? combineDateTime(dateTo, timeTo)
          : timeTo
            ? combineDateTime(dateFrom, timeTo)
            : null;
      const payload = {
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        locationName: locationName.trim(),
        latitude,
        longitude,
        date: startDate,
        endDate: endDate || undefined,
      };

      await createEvent(payload);
      Alert.alert("Başarılı", "Etkinlik kaydedildi.");
      setTitle("");
      setDescription("");
      setCategory("");
      setLocationName("");
      setLatitude(null);
      setLongitude(null);
      setDateFrom("");
      setDateTo("");
      setTimeFrom("");
      setTimeTo("");
      setDateMode("single");
      setRangeStage("start");
      setTimeStage("start");
      navigation.navigate("HomeTab", { screen: "Home", params: { refresh: true } });
    } catch (err) {
      setError(err.message || "Kayıt başarısız.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Etkinlik Ekle</Text>

        <Text style={styles.label}>Başlık *</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Etkinlik başlığı"
          placeholderTextColor="rgba(226, 232, 240, 0.55)"
        />

        <Text style={styles.label}>Açıklama</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={description}
          onChangeText={setDescription}
          placeholder="Kısa açıklama"
          placeholderTextColor="rgba(226, 232, 240, 0.55)"
          multiline
        />

        <Text style={styles.label}>Kategori</Text>
        <TextInput
          style={styles.input}
          value={category}
          onChangeText={setCategory}
          placeholder="Örn: Teknoloji"
          placeholderTextColor="rgba(226, 232, 240, 0.55)"
        />

        <Text style={styles.label}>Tarih</Text>
        <View style={styles.dateModeRow}>
          <TouchableOpacity
            style={[styles.dateModeButton, dateMode === "single" && styles.dateModeActive]}
            onPress={() => setDateMode("single")}
          >
            <Text style={[styles.dateModeText, dateMode === "single" && styles.dateModeTextActive]}>
              Tek Gün
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dateModeButton, dateMode === "range" && styles.dateModeActive]}
            onPress={() => setDateMode("range")}
          >
            <Text style={[styles.dateModeText, dateMode === "range" && styles.dateModeTextActive]}>
              Tarih Aralığı
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.datePickerRow}>
          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={() => {
              setRangeStage("start");
              setCalendarOpen(true);
            }}
          >
            <Text style={styles.datePickerLabel}>
              {dateMode === "single" ? "Tarih" : "Başlangıç"}
            </Text>
            <Text style={styles.datePickerValue}>{dateFrom || "Seç"}</Text>
          </TouchableOpacity>
          {dateMode === "range" ? (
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
          ) : null}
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

        <Text style={styles.label}>Saat</Text>
        <View style={styles.datePickerRow}>
          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={() => {
              setTimeStage("start");
              setTimePickerOpen(true);
            }}
          >
            <Text style={styles.datePickerLabel}>Başlangıç</Text>
            <Text style={styles.datePickerValue}>{timeFrom || "Seç"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={() => {
              setTimeStage("end");
              setTimePickerOpen(true);
            }}
          >
            <Text style={styles.datePickerLabel}>Bitiş</Text>
            <Text style={styles.datePickerValue}>{timeTo || "Seç"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.dateClear}
            onPress={() => {
              setTimeFrom("");
              setTimeTo("");
            }}
          >
            <Text style={styles.dateClearText}>Temizle</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Konum</Text>
        <TextInput
          style={styles.input}
          value={locationName}
          onChangeText={setLocationName}
          placeholder="Kampüs bölgesi / mekan"
          placeholderTextColor="rgba(226, 232, 240, 0.55)"
        />

        {Platform.OS === "web" ? (
          <WebMapPicker
            campus={campus}
            latitude={latitude}
            longitude={longitude}
            onPick={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
              setError("");
            }}
            onInvalid={() => setError("Kampus disinda konum secilemez.")}
          />
        ) : (
          <View style={styles.mapBox}>
            <MapView
              ref={mapRef}
              style={styles.map}
              initialRegion={initialRegion}
              scrollEnabled={!!campus?.boundary?.length}
              zoomEnabled={!!campus?.boundary?.length}
              onPress={(e) => {
                const { latitude: lat, longitude: lng } = e.nativeEvent.coordinate;
                if (campus?.boundary?.length) {
                  const ok = isPointInPolygon({ latitude: lat, longitude: lng }, campus.boundary);
                  if (!ok) {
                    setError("Kampüs dışında konum seçilemez.");
                    return;
                  }
                }
                setLatitude(lat);
                setLongitude(lng);
              }}
            >
              {campus?.boundary ? (
                <Polygon
                  coordinates={campus.boundary.map(([lat, lng]) => ({ latitude: lat, longitude: lng }))}
                  strokeColor="rgba(56, 189, 248, 0.9)"
                  fillColor="rgba(56, 189, 248, 0.15)"
                  strokeWidth={2}
                />
              ) : null}
              {latitude && longitude ? (
                <Marker coordinate={{ latitude, longitude }} />
              ) : null}
            </MapView>
            <View style={styles.mapFooter}>
              <Text style={styles.mapFooterText}>
                {latitude && longitude
                  ? `Seçilen konum: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                  : "Haritadan konum seç"}
              </Text>
              <TouchableOpacity style={styles.secondaryButton} onPress={fillFromLocation} disabled={locating}>
                {locating ? (
                  <ActivityIndicator color="#38bdf8" />
                ) : (
                  <Text style={styles.secondaryButtonText}>Konumumu Al</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity style={styles.primaryButton} onPress={onSubmit} disabled={loading}>
          {loading ? <ActivityIndicator color="#0b1224" /> : <Text style={styles.primaryText}>Kaydet</Text>}
        </TouchableOpacity>
      </View>

      <Modal visible={calendarOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.calendarCard}>
            <Text style={styles.calendarTitle}>
              {dateMode === "single" ? "Tarih Seç" : rangeStage === "start" ? "Başlangıç Tarihi" : "Bitiş Tarihi"}
            </Text>
            <Calendar
              onDayPress={onSelectDate}
              markingType={dateMode === "range" ? "period" : undefined}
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
            <TouchableOpacity style={styles.modalClose} onPress={() => setCalendarOpen(false)}>
              <Text style={styles.modalCloseText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={timePickerOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.timeCard}>
            <Text style={styles.calendarTitle}>
              {timeStage === "start" ? "Başlangıç Saati" : "Bitiş Saati"}
            </Text>
            <ScrollView style={styles.timeList}>
              {timeOptions.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={styles.timeOption}
                  onPress={() => {
                    if (timeStage === "start") setTimeFrom(t);
                    else setTimeTo(t);
                    setTimePickerOpen(false);
                  }}
                >
                  <Text style={styles.timeOptionText}>{t}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.modalClose} onPress={() => setTimePickerOpen(false)}>
              <Text style={styles.modalCloseText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: "#0f172a",
  },
  card: {
    backgroundColor: "#0b1224",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 16,
    padding: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#f8fafc",
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: "#94a3b8",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  input: {
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    color: "#e2e8f0",
  },
  multiline: {
    height: 90,
    textAlignVertical: "top",
  },
  datePickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 12,
  },
  dateModeRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  dateModeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
    backgroundColor: "rgba(15, 23, 42, 0.8)",
  },
  dateModeActive: {
    backgroundColor: "#38bdf8",
    borderColor: "#38bdf8",
  },
  dateModeText: {
    color: "#e2e8f0",
    fontSize: 12,
    fontWeight: "700",
  },
  dateModeTextActive: {
    color: "#0b1224",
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
  mapBox: {
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    marginBottom: 12,
  },
  map: {
    width: "100%",
    height: 280,
  },
  webMapImage: {
    width: "100%",
    height: 280,
  },
  mapFooter: {
    backgroundColor: "#0b1224",
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.25)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  mapFooterText: {
    color: "#94a3b8",
    fontSize: 12,
    flex: 1,
  },
  secondaryButton: {
    backgroundColor: "rgba(148, 163, 184, 0.18)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  secondaryButtonText: {
    color: "#e2e8f0",
    fontWeight: "700",
    fontSize: 12,
  },
  primaryButton: {
    backgroundColor: "#38bdf8",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  primaryText: {
    color: "#0b1224",
    fontWeight: "800",
  },
  error: {
    color: "#f87171",
    marginBottom: 10,
  },
  webMapNotice: {
    backgroundColor: "rgba(148, 163, 184, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  webMapText: {
    color: "#94a3b8",
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.7)",
    alignItems: "center",
    justifyContent: "center",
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
  modalClose: {
    marginTop: 10,
    backgroundColor: "#111827",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  modalCloseText: {
    color: "#e2e8f0",
    fontWeight: "700",
  },
  timeCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#0b1224",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    maxHeight: 420,
  },
  timeList: {
    maxHeight: 280,
  },
  timeOption: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.2)",
  },
  timeOptionText: {
    color: "#e2e8f0",
    fontWeight: "600",
  },
});
