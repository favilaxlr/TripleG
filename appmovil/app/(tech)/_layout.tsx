import { Stack } from "expo-router";
import { Image, View } from "react-native";
import { colors } from "@/constants/theme";

const logo = require("../../assets/images/logo.png");

function HeaderLogo() {
  return (
    <View style={{ marginRight: 8 }}>
      <Image
        source={logo}
        style={{ width: 46, height: 38 }}
        resizeMode="contain"
        accessibilityLabel="Triple G"
      />
    </View>
  );
}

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
      <Stack.Screen
        name="index"
        options={{
          title: "Órdenes del día",
          headerLeft: () => <HeaderLogo />,
        }}
      />
      <Stack.Screen name="order/[id]" options={{ title: "Detalle de orden" }} />
    </Stack>
  );
}
