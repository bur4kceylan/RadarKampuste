import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import L from "leaflet";
import { getEvents } from "../services/api";
import { getSession, loadSession } from "../services/session";
import universities from "../data/universities.bitlis.json";

const DEFAULT_CENTER = [41.0082, 28.9784];
const DEFAULT_ZOOM = 14;

const ensureLeafletCss = () => {
  if (typeof document === "undefined") return;
  if (document.getElementById("leaflet-css")) return;
  const link = document.createElement("link");
  link.id = "leaflet-css";
  link.rel = "stylesheet";
  link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
  document.head.appendChild(link);
};

L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

export default function MapScreen() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sessionData, setSessionData] = useState(getSession());
  const mapRef = useRef(null);
  const mapElRef = useRef(null);
  const markersRef = useRef(null);
  const campusRef = useRef(null);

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

  useEffect(() => {
    ensureLeafletCss();
  }, []);

  useEffect(() => {
    if (!mapElRef.current) return;

    const center = (() => {
      if (withCoords.length > 0) return [withCoords[0].latitude, withCoords[0].longitude];
      const uni = universities.find((u) => u.name === sessionData?.university);
      if (uni) return [uni.latitude, uni.longitude];
      return DEFAULT_CENTER;
    })();

    const uni = universities.find((u) => u.name === sessionData?.university);
    const boundary = uni?.boundary || null;

    if (!mapRef.current) {
      mapRef.current = L.map(mapElRef.current).setView(center, DEFAULT_ZOOM);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(mapRef.current);
      markersRef.current = L.layerGroup().addTo(mapRef.current);
      campusRef.current = L.layerGroup().addTo(mapRef.current);
    } else {
      mapRef.current.setView(center, DEFAULT_ZOOM);
    }

    if (markersRef.current) {
      markersRef.current.clearLayers();
      withCoords.forEach((event) => {
        const marker = L.marker([event.latitude, event.longitude]);
        const dateText = event?.date ? new Date(event.date).toLocaleString() : "-";
        const locationText = event?.locationName || event?.location || "-";
        marker.bindPopup(
          `<strong>${event?.title || "Etkinlik"}</strong><br/>Tarih: ${dateText}<br/>Konum: ${locationText}`
        );
        marker.addTo(markersRef.current);
      });
    }

    if (campusRef.current) {
      campusRef.current.clearLayers();
      if (boundary) {
        const polygon = L.polygon(boundary, {
          color: "#2563eb",
          weight: 2,
          fillColor: "#2563eb",
          fillOpacity: 0.15,
        }).addTo(campusRef.current);
        mapRef.current.fitBounds(polygon.getBounds(), { padding: [30, 30] });
        mapRef.current.setMaxBounds(polygon.getBounds().pad(0.2));
        mapRef.current.setMinZoom(DEFAULT_ZOOM);
      }
    }
  }, [withCoords, sessionData]);

  return (
    <View style={styles.container}>
      {withoutCoords.length > 0 && (
        <Text style={styles.info}>{withoutCoords.length} etkinlikte konum yok</Text>
      )}
      {sessionData?.university ? (
        <Text style={styles.info}>
          Üniversite: {sessionData.university}
          {universities.find((u) => u.name === sessionData.university)?.boundary
            ? " (sınır var)"
            : " (sınır yok)"}
        </Text>
      ) : (
        <Text style={styles.info}>Üniversite bilgisi yok (lütfen giriş yap).</Text>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.mapWrapper}>
        <div ref={mapElRef} style={styles.map} />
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
  mapWrapper: {
    flex: 1,
  },
  map: {
    width: "100%",
    height: "100%",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.5)",
  },
});
