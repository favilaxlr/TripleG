import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { colors } from "@/constants/theme";
import { api, personName, workAddress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { WorkOrder } from "@/lib/types";

function startOfWeekMonday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatMins(mins: number): string {
  const rounded = Math.round(mins);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export default function TechScheduleScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [weekAnchor, setWeekAnchor] = useState(() => new Date());
  const [selectedKey, setSelectedKey] = useState(() => dateKey(new Date()));
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weekDays = useMemo(() => {
    const mon = startOfWeekMonday(weekAnchor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
  }, [weekAnchor]);

  const load = useCallback(async () => {
    if (!token) return;
    const from = new Date(weekDays[0]);
    from.setHours(0, 0, 0, 0);
    const to = new Date(weekDays[6]);
    to.setHours(23, 59, 59, 999);
    try {
      const { workOrders } = await api.listWorkOrders(token, {
        from: from.toISOString(),
        to: to.toISOString(),
      });
      setOrders(workOrders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando agenda");
    }
  }, [token, weekDays]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const byDay = useMemo(() => {
    const map = new Map<string, WorkOrder[]>();
    for (const wo of orders) {
      if (!wo.scheduledDate) continue;
      const key = dateKey(new Date(wo.scheduledDate));
      const list = map.get(key) || [];
      list.push(wo);
      map.set(key, list);
    }
    return map;
  }, [orders]);

  const weekStats = useMemo(() => {
    let est = 0;
    let worked = 0;
    for (const wo of orders) {
      est += wo.estimatedDurationMinutes || 60;
      worked += wo.totalWorkedMinutes || 0;
    }
    return { total: orders.length, est, worked };
  }, [orders]);

  const dayOrders = byDay.get(selectedKey) || [];
  const todayKey = dateKey(new Date());

  function shiftWeek(delta: number) {
    const next = new Date(weekAnchor);
    next.setDate(next.getDate() + delta * 7);
    setWeekAnchor(next);
    const nextMon = startOfWeekMonday(next);
    setSelectedKey(dateKey(nextMon));
  }

  return (
    <Screen
      title="Agenda semanal"
      subtitle="Tus horarios asignados y control de horas de la semana."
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
      {/* Week KPI Summary */}
      <View className="mb-4 flex-row gap-2">
        <View className="flex-1 border border-border bg-white p-3">
          <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-slate">
            Semana
          </Text>
          <Text className="mt-1 text-lg font-semibold text-primary">
            {weekStats.total} citas
          </Text>
        </View>
        <View className="flex-1 border border-border bg-white p-3">
          <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-slate">
            Estimado
          </Text>
          <Text className="mt-1 text-lg font-semibold text-primary">
            {formatMins(weekStats.est)}
          </Text>
        </View>
        <View className="flex-1 border border-border bg-white p-3">
          <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-slate">
            Trabajado
          </Text>
          <Text className="mt-1 text-lg font-semibold text-accent">
            {formatMins(weekStats.worked)}
          </Text>
        </View>
      </View>

      {/* Week Navigation */}
      <View className="mb-3 flex-row items-center justify-between border border-border bg-white px-3 py-2">
        <Pressable
          onPress={() => shiftWeek(-1)}
          className="border border-border bg-ice px-3 py-1.5"
        >
          <Text className="text-xs font-semibold text-primary">← Ant.</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            const now = new Date();
            setWeekAnchor(now);
            setSelectedKey(dateKey(now));
          }}
        >
          <Text className="text-xs font-semibold text-primary">
            {weekDays[0].toLocaleDateString("es-US", {
              month: "short",
              day: "numeric",
            })}{" "}
            –{" "}
            {weekDays[6].toLocaleDateString("es-US", {
              month: "short",
              day: "numeric",
            })}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => shiftWeek(1)}
          className="border border-border bg-ice px-3 py-1.5"
        >
          <Text className="text-xs font-semibold text-primary">Sig. →</Text>
        </Pressable>
      </View>

      {/* 7-Day Selector Strip */}
      <View className="mb-4 flex-row gap-1">
        {weekDays.map((day) => {
          const key = dateKey(day);
          const count = (byDay.get(key) || []).length;
          const selected = key === selectedKey;
          const isToday = key === todayKey;

          return (
            <Pressable
              key={key}
              onPress={() => setSelectedKey(key)}
              className="flex-1 items-center border py-2"
              style={{
                borderColor: selected
                  ? colors.primary
                  : isToday
                    ? colors.accent
                    : colors.border,
                backgroundColor: selected ? colors.primary : colors.white,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  color: selected ? "#FFFFFFCC" : colors.slate,
                  textTransform: "uppercase",
                }}
              >
                {day.toLocaleDateString("es-US", { weekday: "narrow" })}
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color: selected ? colors.white : colors.primary,
                  marginTop: 2,
                }}
              >
                {day.getDate()}
              </Text>
              <View
                style={{
                  marginTop: 3,
                  height: 6,
                  width: 6,
                  borderRadius: 3,
                  backgroundColor:
                    count > 0
                      ? selected
                        ? colors.accent
                        : colors.accent
                      : "transparent",
                }}
              />
            </Pressable>
          );
        })}
      </View>

      {error ? <Text className="mb-3 text-sm text-red-700">{error}</Text> : null}

      {/* Selected Day Orders */}
      {dayOrders.length === 0 ? (
        <Card>
          <Text className="text-sm text-slate">
            Sin citas programadas para el{" "}
            {new Date(selectedKey + "T12:00:00").toLocaleDateString("es-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
            })}
            .
          </Text>
        </Card>
      ) : (
        dayOrders.map((wo) => {
          const start = wo.scheduledDate ? new Date(wo.scheduledDate) : null;
          const mins = wo.estimatedDurationMinutes || 60;
          return (
            <View key={wo._id} className="mb-3">
              <Card>
                <Pressable
                  onPress={() => router.push(`/(tech)/order/${wo._id}`)}
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-semibold text-accent">
                      {start
                        ? start.toLocaleTimeString("es-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Sin hora"}{" "}
                      · {mins} min
                    </Text>
                    <Text className="text-[11px] font-semibold uppercase text-slate">
                      {wo.status}
                    </Text>
                  </View>
                  <Text className="mt-1.5 text-base font-semibold text-primary">
                    {wo.title || "Orden de trabajo"}
                  </Text>
                  <Text className="mt-1 text-xs text-carbon">
                    {personName(wo.clientId)}
                  </Text>
                  <Text className="mt-0.5 text-xs text-slate">
                    {workAddress(wo) || "Sin dirección"}
                  </Text>
                </Pressable>
              </Card>
            </View>
          );
        })
      )}
    </Screen>
  );
}
