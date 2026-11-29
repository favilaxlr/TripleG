import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { colors } from "@/constants/theme";
import { api, clientPhone, crewName, personName, workAddress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  callPhone,
  openInMaps,
  openInWaze,
  openWhatsAppEnCamino,
} from "@/lib/maps";
import type { WorkOrder, WorkOrderStatus } from "@/lib/types";

const statusLabel: Record<WorkOrderStatus, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En curso",
  COMPLETED: "Completada",
};

const statusColors: Record<
  WorkOrderStatus,
  { bg: string; border: string; text: string }
> = {
  PENDING: { bg: "#FEF3C7", border: "#FCD34D", text: "#92400E" },
  IN_PROGRESS: { bg: "#E0F2FE", border: "#7DD3FC", text: "#075985" },
  COMPLETED: { bg: "#ECFCCB", border: "#A3E635", text: "#0B3B24" },
};

function formatTimeRange(wo: WorkOrder): string {
  if (!wo.scheduledDate) return "Sin horario";
  const start = new Date(wo.scheduledDate);
  const mins = wo.estimatedDurationMinutes || 60;
  const end = wo.scheduledEndDate
    ? new Date(wo.scheduledEndDate)
    : new Date(start.getTime() + mins * 60_000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString("es-US", { hour: "2-digit", minute: "2-digit" });
  const datePart = start.toLocaleDateString("es-US", {
    month: "short",
    day: "numeric",
  });
  return `${datePart} · ${fmt(start)} – ${fmt(end)} (${mins} min)`;
}

export default function TechHomeScreen() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let completed = 0;
    for (const o of orders) {
      if (o.status === "PENDING") pending += 1;
      else if (o.status === "IN_PROGRESS") inProgress += 1;
      else if (o.status === "COMPLETED") completed += 1;
    }
    return { pending, inProgress, completed };
  }, [orders]);

  async function quickStart(wo: WorkOrder) {
    if (!token) return;
    setBusyId(wo._id);
    setError(null);
    try {
      await api.checkIn(token, wo._id);
      router.push(`/(tech)/order/${wo._id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo iniciar el trabajo"
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen
      title={`Cuadrilla · ${user?.name?.split(" ")[0] || "TECH"}`}
      subtitle="Control de órdenes, rutas y tiempos en campo."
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
      {/* Segmented filter Hoy / Todas */}
      <View className="mb-4 flex-row border border-border bg-white p-1">
        <Pressable
          onPress={() => setShowAll(false)}
          className="flex-1 py-2.5"
          style={{
            backgroundColor: !showAll ? colors.primary : "transparent",
          }}
        >
          <Text
            className="text-center text-xs font-semibold uppercase tracking-[1px]"
            style={{ color: !showAll ? colors.white : colors.slate }}
          >
            Hoy
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setShowAll(true)}
          className="flex-1 py-2.5"
          style={{
            backgroundColor: showAll ? colors.primary : "transparent",
          }}
        >
          <Text
            className="text-center text-xs font-semibold uppercase tracking-[1px]"
            style={{ color: showAll ? colors.white : colors.slate }}
          >
            Todas
          </Text>
        </Pressable>
      </View>

      {/* Quick KPI Strip */}
      <View className="mb-4 flex-row gap-2">
        <View className="flex-1 border border-border bg-white p-3">
          <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-slate">
            Pendientes
          </Text>
          <Text className="mt-1 text-xl font-semibold text-primary">
            {counts.pending}
          </Text>
        </View>
        <View className="flex-1 border border-border bg-white p-3">
          <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-slate">
            En curso
          </Text>
          <Text className="mt-1 text-xl font-semibold text-accent">
            {counts.inProgress}
          </Text>
        </View>
        <View className="flex-1 border border-border bg-white p-3">
          <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-slate">
            Listas
          </Text>
          <Text className="mt-1 text-xl font-semibold text-primary">
            {counts.completed}
          </Text>
        </View>
      </View>

      {error ? (
        <View className="mb-3 border border-red-200 bg-red-50 px-3 py-2.5">
          <Text className="text-xs text-red-700">{error}</Text>
        </View>
      ) : null}

      {!orders.length ? (
        <Card>
          <Text className="text-base font-semibold text-primary">
            {showAll
              ? "Sin órdenes asignadas todavía"
              : "No tienes órdenes programadas para hoy"}
          </Text>
          <Text className="mt-1.5 text-sm leading-5 text-slate">
            {showAll
              ? "Cuando administración te asigne una visita aparecerá aquí automáticamente."
              : "Puedes revisar el resto de tus citas o preparar una propuesta para un cliente en sitio."}
          </Text>
          <View className="mt-4 gap-2">
            {!showAll ? (
              <Button
                label="Ver todas las órdenes"
                variant="primary"
                onPress={() => setShowAll(true)}
              />
            ) : null}
            <Button
              label="Abrir agenda semanal"
              variant="outline"
              onPress={() => router.push("./schedule")}
            />
            <Button
              label="Crear propuesta en sitio"
              variant="accent"
              onPress={() => router.push("./proposals")}
            />
          </View>
        </Card>
      ) : (
        orders.map((wo) => {
          const address = workAddress(wo);
          const phone = clientPhone(wo);
          const client = personName(wo.clientId);
          const chip = statusColors[wo.status] || statusColors.PENDING;
          const timerActive = Boolean(
            wo.timeEntries?.some((e) => !e.endedAt)
          );

          return (
            <View key={wo._id} className="mb-3">
              <Card>
                <Pressable
                  onPress={() => router.push(`/(tech)/order/${wo._id}`)}
                >
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <View
                      style={{
                        backgroundColor: chip.bg,
                        borderColor: chip.border,
                        borderWidth: 1,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Text
                        style={{
                          color: chip.text,
                          fontSize: 10,
                          fontWeight: "700",
                          textTransform: "uppercase",
                        }}
                      >
                        {statusLabel[wo.status] || wo.status}
                      </Text>
                    </View>

                    {timerActive ? (
                      <Text className="text-[11px] font-semibold text-accent">
                        ● Cronómetro activo
                      </Text>
                    ) : wo.totalWorkedMinutes ? (
                      <Text className="text-[11px] text-slate">
                        Trabajado: {Math.round(wo.totalWorkedMinutes)} min
                      </Text>
                    ) : null}
                  </View>

                  <Text className="mt-2.5 text-base font-semibold text-primary">
                    {wo.title || "Orden de trabajo"}
                  </Text>
                  <Text className="mt-1 text-xs font-medium text-accent">
                    {formatTimeRange(wo)}
                  </Text>
                  {crewName(wo) ? (
                    <Text className="mt-1 text-xs font-semibold text-primary">
                      Cuadrilla: {crewName(wo)}
                    </Text>
                  ) : null}
                  <Text className="mt-1.5 text-sm text-carbon">
                    Cliente: {client}
                  </Text>
                  <Text className="mt-0.5 text-xs text-slate">
                    {address || "Sin dirección registrada"}
                  </Text>
                </Pressable>

                {/* Navigation & Quick Contact Row */}
                <View className="mt-3.5 flex-row flex-wrap gap-2">
                  {address ? (
                    <>
                      <Pressable
                        onPress={() => openInMaps(address)}
                        className="border border-border bg-ice px-3 py-2"
                      >
                        <Text className="text-xs font-medium text-primary">
                          Maps
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => openInWaze(address)}
                        className="border border-border bg-ice px-3 py-2"
                      >
                        <Text className="text-xs font-medium text-primary">
                          Waze
                        </Text>
                      </Pressable>
                    </>
                  ) : null}
                  {phone ? (
                    <>
                      <Pressable
                        onPress={() => callPhone(phone)}
                        className="border border-border bg-ice px-3 py-2"
                      >
                        <Text className="text-xs font-medium text-primary">
                          Llamar
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          openWhatsAppEnCamino(phone, client, wo.title)
                        }
                        className="border border-accent bg-ice px-3 py-2"
                      >
                        <Text className="text-xs font-semibold text-primary">
                          WhatsApp
                        </Text>
                      </Pressable>
                    </>
                  ) : null}
                </View>

                {/* Primary Action */}
                <View className="mt-3 flex-row gap-2">
                  {wo.status === "PENDING" ? (
                    <>
                      <View className="flex-1">
                        <Button
                          label="Iniciar trabajo"
                          variant="accent"
                          loading={busyId === wo._id}
                          onPress={() => quickStart(wo)}
                        />
                      </View>
                      <View className="flex-1">
                        <Button
                          label="Ver detalle"
                          variant="outline"
                          onPress={() =>
                            router.push(`/(tech)/order/${wo._id}`)
                          }
                        />
                      </View>
                    </>
                  ) : (
                    <View className="flex-1">
                      <Button
                        label={
                          wo.status === "IN_PROGRESS"
                            ? "Continuar / Evidencias"
                            : "Ver resumen"
                        }
                        variant={
                          wo.status === "IN_PROGRESS" ? "accent" : "outline"
                        }
                        onPress={() => {
                          router.push(`/(tech)/order/${wo._id}`);
                        }}
                      />
                    </View>
                  )}
                </View>
              </Card>
            </View>
          );
        })
      )}
    </Screen>
  );
}
