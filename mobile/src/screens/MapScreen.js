import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { getEvents } from "../services/api";
import { getSession, loadSession } from "../services/session";
import universities from "../data/universities.bitlis.json";

let MapView;
let Marker;
let Callout;
let Polygon;

if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
  Callout = maps.Callout;
  Polygon = maps.Polygon;
}

const DEFAULT_REGION = {
  latitude: 41.0082,
  longitude: 28.9784,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

const normalizeText = (value) => String(value || "").toLowerCase().trim();

export default function MapScreen() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const mapRef = useRef(null);
  const [sessionData, setSessionData] = useState(getSession());
  const [debugUni, setDebugUni] = useState("");

  const fetchEvents = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getEvents();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Etkinlikler getirilemedi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    loadSession().then((s) => setSessionData(s));
  }, []);

  const { withCoords, withoutCoords } = useMemo(() => {
    const withCoordsList = [];
    const withoutCoordsList = [];

    events.forEach((event) => {
      const lat = Number(event?.latitude);
      const lng = Number(event?.longitude);
      const valid =
        !Number.isNaN(lat) &&
        !Number.isNaN(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180;

      if (valid) {
        withCoordsList.push({ ...event, latitude: lat, longitude: lng });
      } else {
        withoutCoordsList.push(event);
      }
    });

    return { withCoords: withCoordsList, withoutCoords: withoutCoordsList };
  }, [events]);

  const initialRegion = useMemo(() => {
    if (withCoords.length > 0) {
      return {
        latitude: withCoords[0].latitude,
        longitude: withCoords[0].longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };
    }
    const uni = universities.find((u) => u.name === sessionData?.university);
    if (uni) {
      return {
        latitude: uni.latitude,
        longitude: uni.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };
    }
    return DEFAULT_REGION;
  }, [withCoords, sessionData]);

  const campusBoundary = useMemo(() => {
    const uni = universities.find((u) => u.name === sessionData?.university);
    return uni?.boundary || null;
  }, [sessionData]);

  const campusOnly = useMemo(() => {
    const uniName = normalizeText(sessionData?.university);
    const uni = universities.find((u) => normalizeText(u.name) === uniName);
    return !!uni?.boundary?.length;
  }, [sessionData]);

  const campusRegion = useMemo(() => {
    if (!campusBoundary || campusBoundary.length < 3) return null;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    campusBoundary.forEach(([lat, lng]) => {
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
    });
    const latitude = (minLat + maxLat) / 2;
    const longitude = (minLng + maxLng) / 2;
    const latitudeDelta = Math.max(0.01, (maxLat - minLat) * 1.4);
    const longitudeDelta = Math.max(0.01, (maxLng - minLng) * 1.4);
    return { latitude, longitude, latitudeDelta, longitudeDelta };
  }, [campusBoundary]);

  useEffect(() => {
    setDebugUni(sessionData?.university || "");
  }, [sessionData]);

  useEffect(() => {
    if (!campusBoundary || !mapRef.current) return;
    const coords = campusBoundary.map(([lat, lng]) => ({ latitude: lat, longitude: lng }));
    mapRef.current.fitToCoordinates(coords, {
      edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
      animated: false,
    });
  }, [campusBoundary]);

  if (Platform.OS === "web") {
    return (
      <View style={styles.container}>
        <Text style={styles.info}>
          Harita görünümü web’de desteklenmiyor. Lütfen mobil emülatör veya cihazda deneyin.
        </Text>
      </View>
    );
  }

  if (campusOnly && !campusBoundary) {
    return (
      <View style={styles.container}>
        <Text style={styles.info}>
          Kampüs haritası şu an yüklenemiyor. Lütfen üniversite bilgisini kontrol et.
        </Text>
      </View>
    );
  }

  const mapProps = campusOnly && campusRegion ? { region: campusRegion } : { initialRegion };

  return (
    <View style={styles.container}>
      {withoutCoords.length > 0 && (
        <Text style={styles.info}>{withoutCoords.length} etkinlikte konum yok</Text>
      )}
      {debugUni ? <Text style={styles.info}>Üniversite: {debugUni}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          {...mapProps}
          scrollEnabled={!campusOnly}
          zoomEnabled={!campusOnly}
          rotateEnabled={!campusOnly}
          pitchEnabled={!campusOnly}
        >
          {campusBoundary ? (
            <Polygon
              coordinates={campusBoundary.map(([lat, lng]) => ({ latitude: lat, longitude: lng }))}
              strokeColor="rgba(37, 99, 235, 0.9)"
              fillColor="rgba(37, 99, 235, 0.15)"
              strokeWidth={2}
            />
          ) : null}
          {withCoords.map((event) => (
            <Marker
              key={event._id?.toString() || event.title}
              coordinate={{ latitude: event.latitude, longitude: event.longitude }}
              title={event.title}
            >
              <Callout>
                <View style={styles.callout}>
                  <Text style={styles.calloutTitle}>{event.title}</Text>
                  <Text style={styles.calloutText}>
                    Tarih:{" "}
                    {event?.date ? new Date(event.date).toLocaleString() : "-"}
                    {event?.endDate ? ` • ${new Date(event.endDate).toLocaleString()}` : ""}
                  </Text>
                  <Text style={styles.calloutText}>Konum: {event?.location || "-"}</Text>
                </View>
              </Callout>
            </Marker>
          ))}
        </MapView>
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#1f6feb" />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f6f7fb",
    paddingTop: 8,
  },
  info: {
    marginHorizontal: 16,
    marginBottom: 6,
    color: "#334155",
    fontSize: 12,
  },
  error: {
    marginHorizontal: 16,
    marginBottom: 6,
    color: "#b91c1c",
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.5)",
  },
  callout: {
    width: 200,
  },
  calloutTitle: {
    fontWeight: "700",
    marginBottom: 4,
  },
  calloutText: {
    fontSize: 12,
  },
});
