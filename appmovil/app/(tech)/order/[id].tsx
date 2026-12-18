import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import {
  callPhone,
  openInMaps,
  openInWaze,
  openWhatsAppEnCamino,
} from "@/lib/maps";
import { api, clientPhone, mediaUrl, personName, workAddress } from "@/lib/api";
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
  const [dataSaver, setDataSaver] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeEntry = order?.timeEntries?.find((e) => !e.endedAt) || null;

  useEffect(() => {
    if (!activeEntry) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeEntry]);

  const load = useCallback(async () => {
    if (!token || !id) return;
    try {
      const { workOrder } = await api.getWorkOrder(token, id);
      setOrder(workOrder);
      setNotes(workOrder.techNotes || "");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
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
      setError("Location permission denied");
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
      try {
        await captureLocation();
      } catch {
        // GPS optional on web/desktop browsers
      }
      const { workOrder } = await api.checkIn(token, id);
      setOrder(workOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed");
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
      setError(err instanceof Error ? err.message : "Check-out failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleTimer() {
    if (!token || !id) return;
    setBusy(true);
    setError(null);
    try {
      const res = activeEntry
        ? await api.stopWorkTimer(token, id)
        : await api.startWorkTimer(token, id);
      setOrder(res.workOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Timer error");
    } finally {
      setBusy(false);
    }
  }

  async function appendAssetToForm(
    form: FormData,
    item: ImagePicker.ImagePickerAsset,
    kind: "before" | "after"
  ) {
    const filename = item.fileName || `${kind}-${Date.now()}.jpg`;
    if (Platform.OS === "web") {
      const webAsset = item as ImagePicker.ImagePickerAsset & { file?: File };
      if (webAsset.file instanceof File) {
        form.append("photos", webAsset.file, webAsset.file.name || filename);
        return;
      }
      const resp = await fetch(item.uri);
      const blob = await resp.blob();
      form.append("photos", blob, filename);
      return;
    }
    form.append("photos", {
      uri: item.uri,
      name: filename,
      type: item.mimeType || "image/jpeg",
    } as unknown as Blob);
  }

  async function uploadPhotos(kind: "before" | "after") {
    if (!token || !id) return;
    setError(null);
    const quality = dataSaver ? 0.45 : 0.75;
    let assets: ImagePicker.ImagePickerAsset[] = [];

    if (Platform.OS === "web") {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality,
        allowsMultipleSelection: true,
        selectionLimit: 4,
      });
      if (picked.canceled) return;
      assets = picked.assets;
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.granted) {
        const shot = await ImagePicker.launchCameraAsync({ quality });
        if (!shot.canceled) assets = shot.assets;
      } else {
        const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!lib.granted) {
          setError("Camera or photo library permission is required");
          return;
        }
        const picked = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality,
          allowsMultipleSelection: true,
          selectionLimit: 4,
        });
        if (!picked.canceled) assets = picked.assets;
      }
    }

    if (!assets.length) return;
    setBusy(true);
    try {
      const form = new FormData();
      for (const item of assets) {
        await appendAssetToForm(form, item, kind);
      }
      const { workOrder } = await api.uploadWorkPhotos(token, id, kind, form);
      setOrder(workOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <Screen title="Work order">
        <Text className="text-sm text-slate">
          {error || "Loading work order…"}
        </Text>
      </Screen>
    );
  }

  const address = workAddress(order);
  const phone = clientPhone(order);
  const clientName = personName(order.clientId);
  const liveMs = activeEntry
    ? Math.max(0, nowMs - new Date(activeEntry.startedAt).getTime())
    : 0;
  const totalWorked = Math.round(
    (order.totalWorkedMinutes || 0) + (activeEntry ? liveMs / 60_000 : 0)
  );
  const estMins = order.estimatedDurationMinutes || 60;
  const liveSec = Math.floor(liveMs / 1000);
  const liveHms = [
    Math.floor(liveSec / 3600),
    Math.floor((liveSec % 3600) / 60),
    liveSec % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

  return (
    <Screen title={order.title || "Work order"}>
      {error ? <Text className="mb-3 text-sm text-red-700">{error}</Text> : null}

      <Card>
        <Text className="text-xs uppercase tracking-[2px] text-slate">
          {order.status}
        </Text>
        <Text className="mt-2 text-sm text-slate">
          Client: {personName(order.clientId)}
        </Text>
        <Text className="mt-1 text-sm text-slate">{address || "No address"}</Text>
        <Text className="mt-2 text-xs text-primary">
          Time worked: {totalWorked} min / Est. {estMins} min
          {activeEntry ? ` · In progress (${liveHms})` : ""}
        </Text>
        {coords ? (
          <Text className="mt-2 text-xs text-slate">GPS: {coords}</Text>
        ) : null}
        {order.checkedInAt ? (
          <Text className="mt-2 text-xs text-slate">
            Check-in: {new Date(order.checkedInAt).toLocaleString("en-US")}
          </Text>
        ) : null}
        {order.checkedOutAt ? (
          <Text className="mt-1 text-xs text-slate">
            Check-out: {new Date(order.checkedOutAt).toLocaleString("en-US")}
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

      {phone ? (
        <View className="mt-2 flex-row gap-2">
          <View className="flex-1">
            <Button
              label="Call client"
              variant="outline"
              onPress={() => callPhone(phone)}
            />
          </View>
          <View className="flex-1">
            <Button
              label='WhatsApp "On the way"'
              variant="outline"
              onPress={() =>
                openWhatsAppEnCamino(phone, clientName, order.title)
              }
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

      {order.status !== "COMPLETED" ? (
        <View className="mt-2">
          <Button
            label={activeEntry ? "Pause timer" : "Resume timer"}
            variant="outline"
            onPress={toggleTimer}
            loading={busy}
          />
        </View>
      ) : null}

      <View className="mt-4">
        <Card>
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-sm font-medium text-primary">
              Photo evidence
            </Text>
            <Pressable
              onPress={() => setDataSaver((v) => !v)}
              className="border border-border bg-ice px-2.5 py-1"
            >
              <Text className="text-[11px] font-medium text-primary">
                Data saver: {dataSaver ? "ON" : "OFF"}
              </Text>
            </Pressable>
          </View>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button
                label="Before photo"
                variant="outline"
                onPress={() => uploadPhotos("before")}
                loading={busy}
              />
            </View>
            <View className="flex-1">
              <Button
                label="After photo"
                variant="outline"
                onPress={() => uploadPhotos("after")}
                loading={busy}
              />
            </View>
          </View>

          <PhotoGrid label="Before" photos={order.beforePhotos || []} />
          <PhotoGrid label="After" photos={order.afterPhotos || []} />
        </Card>
      </View>

      <View className="mt-4">
        <Card>
          <Text className="mb-2 text-sm font-medium text-primary">
            Technician notes
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
            className="min-h-[96px] border border-border px-3 py-2.5 text-sm text-carbon"
            placeholder="Job notes…"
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
        <Text className="text-sm text-slate">No photos</Text>
      )}
    </View>
  );
}
