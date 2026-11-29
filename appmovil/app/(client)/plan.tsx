import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { SavedPaymentMethod, WorkOrder } from "@/lib/types";

export default function ClientPlanScreen() {
  const { token, user } = useAuth();
  const [nextVisit, setNextVisit] = useState<WorkOrder | null>(null);
  const [cards, setCards] = useState<SavedPaymentMethod[]>([]);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        if (!token) return;
        const [woRes, payRes] = await Promise.all([
          api.listWorkOrders(token),
          api.listPaymentMethods(token).catch(() => ({ methods: [] })),
        ]);
        setNextVisit(
          woRes.workOrders.find((o) => o.status !== "COMPLETED") || null
        );
        setCards(payRes.methods || []);
      }
      load().catch(() => setNextVisit(null));
    }, [token])
  );

  return (
    <Screen
      title="Plan de mantenimiento"
      subtitle="Gestiona tu cobertura recurrente de jardinería y riego."
    >
      <Card>
        <Text className="text-xs uppercase tracking-[2px] text-slate">
          Plan actual
        </Text>
        <Text className="mt-2 text-2xl font-semibold text-primary">
          Professional
        </Text>
        <Text className="mt-2 text-sm leading-5 text-slate">
          2 visitas / mes · ajuste de riego · reporte fotográfico · prioridad de
          respuesta. Propiedad: {user?.address || "sin dirección registrada"}.
        </Text>
      </Card>

      <View className="mt-4">
        <Card>
          <Text className="text-sm font-medium text-primary">
            Próxima visita incluida
          </Text>
          {nextVisit ? (
            <>
              <Text className="mt-2 text-sm text-carbon">
                {nextVisit.title || "Visita de mantenimiento"}
              </Text>
              <Text className="mt-1 text-sm text-slate">
                {nextVisit.scheduledDate
                  ? new Date(nextVisit.scheduledDate).toLocaleString("es-US")
                  : "Por programar"}
              </Text>
            </>
          ) : (
            <Text className="mt-2 text-sm text-slate">
              No hay visitas pendientes en este ciclo.
            </Text>
          )}
        </Card>
      </View>

      <View className="mt-4">
        <Card>
          <Text className="text-sm font-medium text-primary">
            Métodos de pago guardados
          </Text>
          {cards.length > 0 ? (
            cards.map((c) => (
              <Text
                key={c.paymentMethodId}
                className="mt-2 border-t border-border pt-2 text-sm text-carbon"
              >
                {c.brand.toUpperCase()} •••• {c.last4} · Vence{" "}
                {String(c.expMonth).padStart(2, "0")}/{c.expYear}
                {c.isDefault ? " (Principal)" : ""}
              </Text>
            ))
          ) : (
            <Text className="mt-2 text-sm text-slate">
              Sin tarjetas guardadas. Registra una tarjeta de forma segura desde
              el portal web en /portal.
            </Text>
          )}
        </Card>
      </View>

      <View className="mt-4">
        <Card>
          <Text className="text-sm font-medium text-primary">Incluye</Text>
          {[
            "Poda y limpieza de camas",
            "Revisión de aspersores",
            "Ajuste de programador",
            "Galería Antes / Después en la app",
          ].map((item) => (
            <Text
              key={item}
              className="mt-2 border-t border-border pt-2 text-sm text-slate"
            >
              {item}
            </Text>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
