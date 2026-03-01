import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { registerUser } from "../services/api";
import { setSession } from "../services/session";
import universities from "../data/universities.bitlis.json";

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [university, setUniversity] = useState(universities[0]?.name || "");
  const [universityQuery, setUniversityQuery] = useState(universities[0]?.name || "");
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(520, width - 40);

  const isWeb = Platform.OS === "web";
  const float = useRef(new Animated.Value(0)).current;
  const [webAnim, setWebAnim] = useState({ a: 0, b: 0, c: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 5000, useNativeDriver: false }),
        Animated.timing(float, { toValue: 0, duration: 5000, useNativeDriver: false }),
      ])
    ).start();
  }, [float]);

  useEffect(() => {
    if (!isWeb) return;
    let raf = 0;
    const loop = (time) => {
      setWebAnim({
        a: Math.sin(time / 1200) * 10,
        b: Math.cos(time / 1400) * 12,
        c: Math.sin(time / 1600) * 8,
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isWeb]);

  const orbTranslate = float.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const Orb = isWeb ? View : Animated.View;

  return (
    <View style={styles.container}>
      <View style={styles.glow} />
      <View style={styles.glowTwo} />
      <Orb
        style={
          isWeb
            ? [styles.orbOne, { transform: [{ translateY: webAnim.a }] }]
            : [styles.orbOne, { transform: [{ translateY: orbTranslate }] }]
        }
      />
      <Orb
        style={
          isWeb
            ? [styles.orbTwo, { transform: [{ translateY: webAnim.b }] }]
            : [styles.orbTwo, { transform: [{ translateY: Animated.multiply(orbTranslate, -1) }] }]
        }
      />
      <Orb
        style={
          isWeb
            ? [styles.orbThree, { transform: [{ translateY: webAnim.c }] }]
            : [styles.orbThree, { transform: [{ translateY: orbTranslate }] }]
        }
      />

      <View style={styles.hero}>
        <View style={styles.logoRow}>
          <View style={styles.logoCircle}>
            <Ionicons name="compass" size={22} color="#0b132b" />
          </View>
          <Text style={styles.brand}>Radar Kampüste</Text>
        </View>
        <Text style={styles.subtitle}>Hızlıca hesap oluştur</Text>
      </View>

      <View style={[styles.card, { width: cardWidth }]}>
        <Text style={styles.title}>Kayıt Ol</Text>

        <Text style={styles.label}>Ad Soyad</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Ad Soyad"
        />

        <Text style={styles.label}>E-posta</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="ornek@mail.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Şifre</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secureTextEntry
        />

        <Text style={styles.label}>Üniversite</Text>
        <TextInput
          style={styles.input}
          value={universityQuery}
          onChangeText={(val) => {
            setUniversityQuery(val);
          }}
          placeholder="Üniversite ara..."
        />
        {universityQuery.trim().length > 0 ? (
          <View style={styles.universityList}>
            {universities
              .filter((u) => u.name.toLowerCase().includes(universityQuery.toLowerCase().trim()))
              .slice(0, 6)
              .map((u) => {
                const active = university === u.name;
                return (
                  <TouchableOpacity
                    key={u.name}
                    style={[styles.universityOption, active && styles.universityOptionActive]}
                    onPress={() => {
                      setUniversity(u.name);
                      setUniversityQuery(u.name);
                    }}
                  >
                    <Text style={[styles.universityText, active && styles.universityTextActive]}>
                      {u.name}
                    </Text>
                    <Text style={styles.universityCity}>{u.city}</Text>
                  </TouchableOpacity>
                );
              })}
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={async () => {
            setError("");
            setLoading(true);
            try {
              const normalizedQuery = universityQuery.trim();
              const matched = universities.find(
                (u) => u.name.toLowerCase() === normalizedQuery.toLowerCase()
              );
              const finalUniversity = matched?.name || university?.trim() || normalizedQuery;
              if (!finalUniversity) {
                setError("Üniversite seçmelisin.");
                setLoading(false);
                return;
              }
              const result = await registerUser({
                name,
                email,
                password,
                university: finalUniversity,
              });
              const token = result?.data?.token;
              const user = result?.data?.user;
              await setSession({
                token,
                email: user?.email || email,
                name: user?.name || name,
                userId: user?.id,
                university: user?.university || finalUniversity,
              });
              navigation.replace("Login");
            } catch (err) {
              setError(err.message || "Kayıt başarısız.");
            } finally {
              setLoading(false);
            }
          }}
          disabled={loading}
        >
          <Text style={styles.primaryButtonText}>{loading ? "..." : "Kayıt Ol"}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("Login")}>
          <Text style={styles.link}>Zaten hesabın var mı? Giriş Yap</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b132b",
    paddingHorizontal: 20,
    paddingTop: 60,
    alignItems: "center",
  },
  glow: {
    position: "absolute",
    top: -120,
    right: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(59, 130, 246, 0.25)",
  },
  glowTwo: {
    position: "absolute",
    bottom: -140,
    left: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(99, 102, 241, 0.18)",
  },
  orbOne: {
    position: "absolute",
    top: 90,
    right: 30,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(226, 232, 240, 0.7)",
  },
  orbTwo: {
    position: "absolute",
    top: 160,
    left: 40,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(165, 180, 252, 0.7)",
  },
  orbThree: {
    position: "absolute",
    bottom: 130,
    right: 60,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(199, 210, 254, 0.8)",
  },
  hero: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logoCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    fontSize: 30,
    fontWeight: "800",
    color: "#fefefe",
  },
  subtitle: {
    marginTop: 6,
    color: "#c7d2fe",
    fontSize: 14,
    textAlign: "center",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    ...(Platform.OS === "web"
      ? { boxShadow: "0 12px 28px rgba(0,0,0,0.12)" }
      : {
          shadowColor: "#000",
          shadowOpacity: 0.12,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 10 },
          elevation: 8,
        }),
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  universityOption: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    backgroundColor: "#f8fafc",
  },
  universityList: {
    marginBottom: 4,
  },
  universityOptionActive: {
    borderColor: "#2563eb",
    backgroundColor: "#eff6ff",
  },
  universityText: {
    fontWeight: "700",
    color: "#0f172a",
  },
  universityTextActive: {
    color: "#1d4ed8",
  },
  universityCity: {
    color: "#64748b",
    fontSize: 12,
    marginTop: 2,
  },
  primaryButton: {
    backgroundColor: "#111827",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  primaryButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  link: {
    marginTop: 12,
    color: "#1d4ed8",
    fontWeight: "600",
    textAlign: "center",
  },
  error: {
    color: "#b91c1c",
    marginBottom: 8,
  },
});
