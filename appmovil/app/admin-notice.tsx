import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth";

export default function AdminNoticeScreen() {
  const { logout, user } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-ice px-6">
      <View className="flex-1 justify-center">
        <Text className="text-sm font-semibold tracking-[4px] text-primary">
          TRIPLE G
        </Text>
        <Text className="mt-3 text-2xl font-semibold text-primary">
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
