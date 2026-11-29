import { Tabs } from "expo-router";
import { Image, Text, View } from "react-native";
import { colors } from "@/constants/theme";

const logo = require("../../assets/images/logo.png");

function HeaderLogo() {
  return (
    <View style={{ marginLeft: 14 }}>
      <Image
        source={logo}
        style={{ width: 46, height: 38 }}
        resizeMode="contain"
        accessibilityLabel="Triple G"
      />
    </View>
  );
}

function TabBadge({
  code,
  focused,
}: {
  code: string;
  focused: boolean;
}) {
  return (
    <View
      style={{
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: focused ? colors.accent : colors.border,
        backgroundColor: focused ? colors.primary : colors.ice,
      }}
    >
      <Text
        style={{
          fontSize: 9,
          fontWeight: "700",
          letterSpacing: 0.6,
          color: focused ? colors.white : colors.slate,
        }}
      >
        {code}
      </Text>
    </View>
  );
}

export default function ClientLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.slate,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
        },
        headerStyle: { backgroundColor: colors.white },
        headerTitleStyle: {
          color: colors.primary,
          fontWeight: "600",
        },
        headerLeft: () => <HeaderLogo />,
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Mi servicio",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="INI" focused={focused} />
          ),
          tabBarLabel: "Inicio",
        }}
      />
      <Tabs.Screen
        name="request"
        options={{
          title: "Solicitar",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="SOL" focused={focused} />
          ),
          tabBarLabel: "Solicitar",
        }}
      />
      <Tabs.Screen
        name="garden"
        options={{
          title: "Mi Jardín",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="JAR" focused={focused} />
          ),
          tabBarLabel: "Jardín",
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: "Mi plan",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="PLN" focused={focused} />
          ),
          tabBarLabel: "Plan",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Mi perfil",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="USR" focused={focused} />
          ),
          tabBarLabel: "Perfil",
        }}
      />
    </Tabs>
  );
}
