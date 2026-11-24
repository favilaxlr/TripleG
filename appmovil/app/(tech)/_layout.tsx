import { Stack } from "expo-router";
import { colors } from "@/constants/theme";

export default function TechLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.white },
        headerTintColor: colors.primary,
        headerTitleStyle: {
          fontWeight: "600",
        },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.ice },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Órdenes del día" }} />
      <Stack.Screen name="order/[id]" options={{ title: "Detalle de orden" }} />
    </Stack>
  );
}
