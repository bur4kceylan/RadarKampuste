import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "rk_session";
let session = { token: null, email: null, name: null, userId: null, avatar: null };

const setSession = async (data) => {
  session = { ...session, ...data };
  try {
    if (Platform.OS === "web") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
};

const loadSession = async () => {
  try {
    const raw =
      Platform.OS === "web"
        ? localStorage.getItem(STORAGE_KEY)
        : await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) session = JSON.parse(raw);
  } catch {
    // ignore parse errors
  }
  return session;
};

const getSession = () => session;

const clearSession = async () => {
  session = { token: null, email: null, name: null, userId: null, avatar: null };
  try {
    if (Platform.OS === "web") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore
  }
};

export { setSession, loadSession, getSession, clearSession };
