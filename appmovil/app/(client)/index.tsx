import { useCallback, useState } from "react";
import { RefreshControl, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { api, workAddress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { WorkOrder } from "@/lib/types";

const statusLabel: Record<string, string> = {
  PENDING: "Programado",
  IN_PROGRESS: "En progreso",
  COMPLETED: "Completado",
};

export default function ClientHomeScreen() {
  const { token, user, logout } = useAuth();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const { workOrders } = await api.listWorkOrders(token);
      setOrders(workOrders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar");
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const next = orders.find((o) => o.status !== "COMPLETED") || orders[0];

  return (
    <Screen
      title={`Hola, ${user?.name?.split(" ")[0] || "cliente"}`}
      subtitle="Estado de tu próximo servicio de poda o revisión de riego."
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
      {error ? <Text className="mb-3 text-sm text-red-700">{error}</Text> : null}

      {next ? (
        <Card>
          <Text className="text-xs uppercase tracking-[2px] text-slate">
            Próximo servicio
          </Text>
          <Text className="mt-2 text-lg font-semibold text-primary">
            {next.title || "Visita Triple G"}
          </Text>
          <Text className="mt-2 text-sm text-slate">
            {statusLabel[next.status] || next.status}
          </Text>
          <Text className="mt-1 text-sm text-slate">
            {next.scheduledDate
              ? new Date(next.scheduledDate).toLocaleString("es-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "Fecha por confirmar"}
          </Text>
          <Text className="mt-1 text-sm text-slate">
            {workAddress(next) || user?.address || "Sin dirección"}
          </Text>
        </Card>
      ) : (
        <Card>
          <Text className="text-sm text-slate">
            No tienes servicios programados. Solicita una visita o reporta una
            fuga desde la pestaña Solicitar.
          </Text>
        </Card>
      )}

      <View className="mt-4">
        <Card>
          <Text className="text-sm font-medium text-primary">Historial</Text>
          {orders.slice(0, 4).map((o) => (
            <View key={o._id} className="mt-3 border-t border-border pt-3">
              <Text className="text-sm text-carbon">
                {o.title || "Orden de trabajo"}
              </Text>
              <Text className="text-xs text-slate">
                {statusLabel[o.status] || o.status}
              </Text>
            </View>
          ))}
          {!orders.length ? (
            <Text className="mt-2 text-sm text-slate">Sin visitas aún.</Text>
          ) : null}
        </Card>
      </View>

      <View className="mt-6">
        <Button label="Cerrar sesión" variant="outline" onPress={logout} />
      </View>
    </Screen>
  );
}
