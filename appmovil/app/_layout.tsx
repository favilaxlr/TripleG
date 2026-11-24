import "../global.css";

import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";
import { AuthProvider, useAuth } from "@/lib/auth";
import { colors } from "@/constants/theme";

export { ErrorBoundary } from "expo-router";

if (Platform.OS !== "web") {
  SplashScreen.preventAutoHideAsync().catch(() => undefined);
}

function AuthRedirect({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const root = segments[0];
    const inAuth = root === "login";
    const inClient = root === "(client)";
    const inTech = root === "(tech)";

    if (!user && !inAuth) {
      router.replace("/login");
      return;
    }

    if (user) {
      if (user.role === "CLIENT" && !inClient) {
        router.replace("/(client)");
        return;
      }
      if (user.role === "TECH" && !inTech) {
        router.replace("/(tech)");
        return;
      }
      if (user.role === "ADMIN" && root !== "admin-notice") {
        router.replace("/admin-notice");
      }
    }
  }, [user, loading, segments, router]);

  return (
    <View style={{ flex: 1, width: "100%", height: "100%", backgroundColor: colors.ice }}>
      {children}
      {loading ? (
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.ice,
          }}
        >
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={{ marginTop: 12, color: colors.slate, fontSize: 13 }}>
            Cargando Triple G…
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== "web") {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, []);

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <AuthRedirect>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="admin-notice" />
          <Stack.Screen name="(client)" />
          <Stack.Screen name="(tech)" />
        </Stack>
      </AuthRedirect>
    </AuthProvider>
  );
}
