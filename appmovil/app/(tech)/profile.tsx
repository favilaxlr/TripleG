import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function TechProfileScreen() {
  const { user, token, logout } = useAuth();
  const [todayCount, setTodayCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        if (!token) return;
        try {
          const { workOrders } = await api.listWorkOrders(token);
          const todayKey = new Date().toISOString().slice(0, 10);
          setTodayCount(
            workOrders.filter(
              (o) =>
                o.scheduledDate &&
                new Date(o.scheduledDate).toISOString().slice(0, 10) ===
                  todayKey
            ).length
          );
          setCompletedCount(
            workOrders.filter((o) => o.status === "COMPLETED").length
          );
        } catch {
          // ignore
        }
      }
      load();
    }, [token])
  );

  const initials = (user?.name || "TG")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <Screen
      title="Perfil Técnico"
      subtitle="Cuenta de cuadrilla Triple G Landscaping and Irrigation LLC."
    >
      <Card>
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center bg-primary">
            <Text className="text-base font-semibold text-white">
              {initials}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-base font-semibold text-primary">
              {user?.name || "Técnico"}
            </Text>
            <Text className="text-xs text-slate">{user?.email}</Text>
            {user?.phone ? (
              <Text className="mt-0.5 text-xs text-slate">{user.phone}</Text>
            ) : null}
          </View>
        </View>
      </Card>

      <View className="mt-4 flex-row gap-3">
        <View className="flex-1">
          <Card>
            <Text className="text-xs uppercase tracking-[1px] text-slate">
              Hoy
            </Text>
            <Text className="mt-1 text-2xl font-semibold text-primary">
              {todayCount}
            </Text>
          </Card>
        </View>
        <View className="flex-1">
          <Card>
            <Text className="text-xs uppercase tracking-[1px] text-slate">
              Completadas
            </Text>
            <Text className="mt-1 text-2xl font-semibold text-accent">
              {completedCount}
            </Text>
          </Card>
        </View>
      </View>

      <View className="mt-6">
        <Button label="Cerrar sesión" variant="outline" onPress={logout} />
      </View>
    </Screen>
  );
}
