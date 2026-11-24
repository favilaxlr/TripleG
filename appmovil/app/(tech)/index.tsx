import { useCallback, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { openInMaps, openInWaze } from "@/lib/maps";
import { api, personName, workAddress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { WorkOrder } from "@/lib/types";

const statusLabel: Record<string, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En sitio",
  COMPLETED: "Completada",
};

export default function TechHomeScreen() {
  const { token, user, logout } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const { workOrders } = await api.listWorkOrders(
        token,
        showAll ? undefined : { date: "today" }
      );
      setOrders(workOrders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar órdenes");
    }
  }, [token, showAll]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <Screen
      title={`Cuadrilla · ${user?.name?.split(" ")[0] || "TECH"}`}
      subtitle="Órdenes asignadas. Abre la dirección en Maps o Waze."
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <View className="mb-4 flex-row gap-2">
        <Pressable
          onPress={() => setShowAll(false)}
          className="flex-1 border border-border bg-white px-3 py-2"
        >
          <Text
            className="text-center text-sm"
            style={{ fontWeight: !showAll ? "600" : "400" }}
          >
            Hoy
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setShowAll(true)}
          className="flex-1 border border-border bg-white px-3 py-2"
        >
          <Text
            className="text-center text-sm"
            style={{ fontWeight: showAll ? "600" : "400" }}
          >
            Todas
          </Text>
        </Pressable>
      </View>

      {error ? <Text className="mb-3 text-sm text-red-700">{error}</Text> : null}

      {!orders.length ? (
        <Card>
          <Text className="text-sm text-slate">
            No hay órdenes {showAll ? "asignadas" : "para hoy"}.
          </Text>
        </Card>
      ) : (
        orders.map((wo) => {
          const address = workAddress(wo);
          return (
            <View key={wo._id} className="mb-3">
              <Card>
                <Pressable
                  onPress={() => router.push(`/(tech)/order/${wo._id}`)}
                >
                  <Text className="text-base font-semibold text-primary">
                    {wo.title || "Orden de trabajo"}
                  </Text>
                  <Text className="mt-1 text-xs uppercase tracking-[2px] text-slate">
                    {statusLabel[wo.status] || wo.status}
                  </Text>
                  <Text className="mt-2 text-sm text-slate">
                    Cliente: {personName(wo.clientId)}
                  </Text>
                  <Text className="mt-1 text-sm text-slate">
                    {address || "Sin dirección"}
                  </Text>
                  <Text className="mt-1 text-sm text-slate">
                    {wo.scheduledDate
                      ? new Date(wo.scheduledDate).toLocaleString("es-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "Sin horario"}
                  </Text>
                </Pressable>

                {address ? (
                  <View className="mt-4 flex-row gap-2">
                    <View className="flex-1">
                      <Button
                        label="Maps"
                        variant="outline"
                        onPress={() => openInMaps(address)}
                      />
                    </View>
                    <View className="flex-1">
                      <Button
                        label="Waze"
                        variant="outline"
                        onPress={() => openInWaze(address)}
                      />
                    </View>
                  </View>
                ) : null}

                <View className="mt-2">
                  <Button
                    label="Abrir orden"
                    variant="accent"
                    onPress={() => router.push(`/(tech)/order/${wo._id}`)}
                  />
                </View>
              </Card>
            </View>
          );
        })
      )}

      <View className="mt-4">
        <Button label="Cerrar sesión" variant="outline" onPress={logout} />
      </View>
    </Screen>
  );
}
