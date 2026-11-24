import { Platform } from "react-native";

/**
 * Web / iOS simulator → localhost
 * Android emulator → 10.0.2.2
 * Physical device → EXPO_PUBLIC_API_URL (LAN IP in .env)
 */
function resolveHosts() {
  if (Platform.OS === "web") {
    return {
      api: "http://localhost:4000/api",
      uploads: "http://localhost:4000",
    };
  }

  if (process.env.EXPO_PUBLIC_API_URL) {
    return {
      api: process.env.EXPO_PUBLIC_API_URL,
      uploads:
        process.env.EXPO_PUBLIC_UPLOADS_URL ||
        process.env.EXPO_PUBLIC_API_URL.replace(/\/api\/?$/, ""),
    };
  }

  if (Platform.OS === "android") {
    return {
      api: "http://10.0.2.2:4000/api",
      uploads: "http://10.0.2.2:4000",
    };
  }

  return {
    api: "http://localhost:4000/api",
    uploads: "http://localhost:4000",
  };
}

const hosts = resolveHosts();

export const API_URL = hosts.api;
export const UPLOADS_URL = hosts.uploads;
