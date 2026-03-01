import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { getProfile, updateProfile } from "../services/api";
import { getSession, setSession } from "../services/session";

export default function ProfileScreen() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);
  const [notice, setNotice] = useState(null);
  const [noticeType, setNoticeType] = useState("info");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await getProfile();
      const data = res?.data;
      setProfile(data);
      setName(data?.name || "");
      setPhone(data?.phone || "");
      setBio(data?.bio || "");
      setAvatar(data?.avatar || "");
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const showNotice = (type, message) => {
    setNoticeType(type);
    setNotice(message);
    if (Platform.OS !== "web") {
      Alert.alert(type === "error" ? "Hata" : "Basarili", message);
    }
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      showNotice("error", "Fotograf izni verilmedi.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets?.[0]?.base64) {
      setAvatar(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const onSave = async () => {
    const session = getSession();
    if (!session?.token) {
      showNotice("error", "Giris gerekli. Lutfen tekrar giris yapin.");
      return;
    }
    setSaving(true);
    try {
      const res = await updateProfile({ name, phone, bio, avatar });
      const user = res?.data;
      await setSession({
        ...session,
        name: user?.name || session?.name,
        avatar: user?.avatar || session?.avatar,
      });
      showNotice("success", "Profil guncellendi.");
    } catch (err) {
      showNotice("error", err?.message || "Profil guncellenemedi.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#38bdf8" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Profil</Text>

        {notice ? (
          <View
            style={[
              styles.notice,
              noticeType === "error" ? styles.noticeError : styles.noticeSuccess,
            ]}
          >
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        <View style={styles.avatarRow}>
          <TouchableOpacity style={styles.avatar} onPress={pickImage}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatarImg} />
            ) : (
              <Text style={styles.avatarText}>+</Text>
            )}
          </TouchableOpacity>
          <View style={styles.avatarInfo}>
            <Text style={styles.avatarTitle}>{name || "Profil Fotoğrafı"}</Text>
            <Text style={styles.avatarHint}>Fotoğraf eklemek için dokun</Text>
          </View>
        </View>

        <Text style={styles.label}>Ad Soyad</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} />

        <Text style={styles.label}>Telefon</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} />

        <Text style={styles.label}>Hakkımda</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={bio}
          onChangeText={setBio}
          multiline
        />

        <TouchableOpacity style={styles.primaryButton} onPress={onSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#0b1224" /> : <Text style={styles.primaryText}>Kaydet</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
    padding: 16,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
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
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: "rgba(148, 163, 184, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
  },
  avatarText: {
    color: "#e2e8f0",
    fontSize: 28,
    fontWeight: "700",
  },
  avatarInfo: {
    flex: 1,
  },
  avatarTitle: {
    color: "#f8fafc",
    fontWeight: "700",
    fontSize: 16,
  },
  avatarHint: {
    color: "#94a3b8",
    marginTop: 4,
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
  primaryButton: {
    backgroundColor: "#38bdf8",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  primaryText: {
    color: "#0b1224",
    fontWeight: "800",
  },
  notice: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  noticeError: {
    backgroundColor: "rgba(248, 113, 113, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.4)",
  },
  noticeSuccess: {
    backgroundColor: "rgba(34, 197, 94, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.4)",
  },
  noticeText: {
    color: "#e2e8f0",
  },
});
