import { useCallback, useState } from "react";
import { Image, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { api, mediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { WorkOrder } from "@/lib/types";

export default function ClientGardenScreen() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        if (!token) return;
        try {
          const { workOrders } = await api.listWorkOrders(token);
          setOrders(
            workOrders.filter(
              (wo) => wo.beforePhotos?.length || wo.afterPhotos?.length
            )
          );
          setError(null);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not load");
        }
      }
      load();
    }, [token])
  );

  return (
    <Screen
      title="My garden"
      subtitle="Before and After photo history for each visit."
    >
      {error ? <Text className="mb-3 text-sm text-red-700">{error}</Text> : null}

      {!orders.length ? (
        <Card>
          <Text className="text-sm text-slate">
            When the technician uploads evidence, it will appear here.
          </Text>
        </Card>
      ) : (
        orders.map((wo) => (
          <View key={wo._id} className="mb-4">
            <Card>
              <Text className="text-base font-semibold text-primary">
                {wo.title || "Visit"}
              </Text>
              <Text className="mt-1 text-xs text-slate">
                {wo.scheduledDate
                  ? new Date(wo.scheduledDate).toLocaleDateString("en-US")
                  : new Date(wo.createdAt).toLocaleDateString("en-US")}
              </Text>

              <PhotoRow label="Before" photos={wo.beforePhotos || []} />
              <PhotoRow label="After" photos={wo.afterPhotos || []} />
            </Card>
          </View>
        ))
      )}
    </Screen>
  );
}

function PhotoRow({ label, photos }: { label: string; photos: string[] }) {
  return (
    <View className="mt-4">
      <Text className="mb-2 text-xs uppercase tracking-[2px] text-slate">
        {label}
      </Text>
      {photos.length ? (
        <View className="flex-row flex-wrap gap-2">
          {photos.map((p) => (
            <Image
              key={p}
              source={{ uri: mediaUrl(p) }}
              className="h-28 w-[48%] bg-ice"
              resizeMode="cover"
            />
          ))}
        </View>
      ) : (
        <Text className="text-sm text-slate">No photos</Text>
      )}
    </View>
  );
}
