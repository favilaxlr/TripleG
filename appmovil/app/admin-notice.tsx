import { Image, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth";

const logo = require("../assets/images/logo.png");

export default function AdminNoticeScreen() {
  const { logout, user } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-ice px-6">
      <View className="flex-1 justify-center">
        <View className="mb-6 self-start">
          <Image
            source={logo}
            style={{ width: 160, height: 128 }}
            resizeMode="contain"
            accessibilityLabel="Triple G Landscaping and Irrigation LLC"
          />
        </View>
        <Text className="text-2xl font-semibold text-primary">
          Panel web requerido
        </Text>
        <Text className="mt-3 text-sm leading-5 text-slate">
          Hola {user?.name}. Las cuentas ADMIN gestionan el CRM desde el sitio
          web en /admin. Esta app está pensada para CLIENT y TECH.
        </Text>
        <View className="mt-8">
          <Button label="Cerrar sesión" variant="outline" onPress={logout} />
        </View>
      </View>
    </SafeAreaView>
  );
}
