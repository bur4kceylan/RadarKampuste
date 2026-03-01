import { Platform } from "react-native";

const envBaseUrl =
  typeof process !== "undefined" && process.env
    ? process.env.EXPO_PUBLIC_API_BASE_URL
    : undefined;

const API_BASE_URL =
  envBaseUrl ||
  Platform.select({
    web: "http://localhost:5000",
    ios: "http://localhost:5000",
    android: "http://10.0.2.2:5000",
    default: "http://localhost:5000",
  });

export { API_BASE_URL };
