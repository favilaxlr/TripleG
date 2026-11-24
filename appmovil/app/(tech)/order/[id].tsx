import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Image, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { openInMaps, openInWaze } from "@/lib/maps";
import { api, mediaUrl, personName, workAddress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/constants/theme";
import type { WorkOrder } from "@/lib/types";

export default function TechOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [coords, setCoords] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !id) return;
    try {
      const { workOrder } = await api.getWorkOrder(token, id);
      setOrder(workOrder);
      setNotes(workOrder.techNotes || "");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar");
    }
  }, [token, id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function captureLocation() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      setError("Permiso de ubicación denegado");
      return;
    }
    const position = await Location.getCurrentPositionAsync({});
    setCoords(
      `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`
    );
  }

  async function doCheckIn() {
    if (!token || !id) return;
    setBusy(true);
    setError(null);
    try {
      await captureLocation();
      const { workOrder } = await api.checkIn(token, id);
      setOrder(workOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in fallido");
    } finally {
      setBusy(false);
    }
  }

  async function doCheckOut() {
    if (!token || !id) return;
    setBusy(true);
    setError(null);
    try {
      const { workOrder } = await api.checkOut(token, id, notes);
      setOrder(workOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-out fallido");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhotos(kind: "before" | "after") {
    if (!token || !id) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    let asset: ImagePicker.ImagePickerAsset | null = null;

    if (perm.granted) {
      const shot = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (!shot.canceled) asset = shot.assets[0];
    } else {
      const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!lib.granted) {
        setError("Se necesita permiso de cámara o galería");
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        allowsMultipleSelection: true,
        selectionLimit: 4,
      });
      if (picked.canceled) return;
      setBusy(true);
      try {
        const form = new FormData();
        for (const item of picked.assets) {
          form.append("photos", {
            uri: item.uri,
            name: item.fileName || `${kind}.jpg`,
            type: item.mimeType || "image/jpeg",
          } as unknown as Blob);
        }
        const { workOrder } = await api.uploadWorkPhotos(
          token,
          id,
          kind,
          form
        );
        setOrder(workOrder);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload fallido");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!asset) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append("photos", {
        uri: asset.uri,
        name: asset.fileName || `${kind}.jpg`,
        type: asset.mimeType || "image/jpeg",
      } as unknown as Blob);
      const { workOrder } = await api.uploadWorkPhotos(token, id, kind, form);
      setOrder(workOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload fallido");
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <Screen title="Orden">
        <Text className="text-sm text-slate">
          {error || "Cargando orden…"}
        </Text>
      </Screen>
    );
  }

  const address = workAddress(order);

  return (
    <Screen title={order.title || "Orden de trabajo"}>
      {error ? <Text className="mb-3 text-sm text-red-700">{error}</Text> : null}

      <Card>
        <Text className="text-xs uppercase tracking-[2px] text-slate">
          {order.status}
        </Text>
        <Text className="mt-2 text-sm text-slate">
          Cliente: {personName(order.clientId)}
        </Text>
        <Text className="mt-1 text-sm text-slate">{address || "Sin dirección"}</Text>
        {coords ? (
          <Text className="mt-2 text-xs text-slate">GPS: {coords}</Text>
        ) : null}
        {order.checkedInAt ? (
          <Text className="mt-2 text-xs text-slate">
            Check-in: {new Date(order.checkedInAt).toLocaleString("es-US")}
          </Text>
        ) : null}
        {order.checkedOutAt ? (
          <Text className="mt-1 text-xs text-slate">
            Check-out: {new Date(order.checkedOutAt).toLocaleString("es-US")}
          </Text>
        ) : null}
      </Card>

      {address ? (
        <View className="mt-3 flex-row gap-2">
          <View className="flex-1">
            <Button
              label="Google Maps"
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

      <View className="mt-4 flex-row gap-2">
        <View className="flex-1">
          <Button
            label="Check-in"
            variant="accent"
            onPress={doCheckIn}
            loading={busy}
            disabled={order.status === "COMPLETED"}
          />
        </View>
        <View className="flex-1">
          <Button
            label="Check-out"
            variant="primary"
            onPress={doCheckOut}
            loading={busy}
            disabled={order.status === "COMPLETED"}
          />
        </View>
      </View>

      <View className="mt-4">
        <Card>
          <Text className="mb-3 text-sm font-medium text-primary">
            Evidencia fotográfica
          </Text>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button
                label="Foto Antes"
                variant="outline"
                onPress={() => uploadPhotos("before")}
                loading={busy}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Foto Después"
                variant="outline"
                onPress={() => uploadPhotos("after")}
                loading={busy}
              />
            </View>
          </View>

          <PhotoGrid label="Antes" photos={order.beforePhotos || []} />
          <PhotoGrid label="Después" photos={order.afterPhotos || []} />
        </Card>
      </View>

      <View className="mt-4">
        <Card>
          <Text className="mb-2 text-sm font-medium text-primary">
            Notas del técnico
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
            className="min-h-[96px] border border-border px-3 py-2.5 text-sm text-carbon"
            placeholder="Observaciones del trabajo…"
            placeholderTextColor={colors.slate}
            textAlignVertical="top"
          />
        </Card>
      </View>
    </Screen>
  );
}

function PhotoGrid({ label, photos }: { label: string; photos: string[] }) {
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
              className="h-24 w-[48%] bg-ice"
              resizeMode="cover"
            />
          ))}
        </View>
      ) : (
        <Text className="text-sm text-slate">Sin fotos</Text>
      )}
    </View>
  );
}
