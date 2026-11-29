import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/constants/theme";
import type { ServiceCategory } from "@/lib/types";
import {
  clientRequestSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";

type Mode = "SERVICE" | "LEAK";

export default function ClientRequestScreen() {
  const { token, user } = useAuth();
  const [mode, setMode] = useState<Mode>("SERVICE");
  const [serviceType, setServiceType] =
    useState<ServiceCategory>("MAINTENANCE");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState(user?.address || "");
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function pickPhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      const library = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!library.granted) {
        setError("Se necesita permiso de cámara o galería");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (!result.canceled) setPhoto(result.assets[0]);
      return;
    }

    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets[0]);
  }

  async function submit() {
    if (!user) return;
    setError(null);
    setMessage(null);

    const effectiveAddress = address.trim() || user.address || "";
    const effectiveDescription =
      mode === "LEAK"
        ? `REPORTE DE FUGA: ${description.trim() || "Fuga en aspersor"}`
        : description.trim();

    const check = validateWithSchema(clientRequestSchema, {
      address: effectiveAddress,
      description: effectiveDescription,
    });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      setError(check.firstError);
      return;
    }
    setFieldErrors({});
    setLoading(true);

    const form = new FormData();
    form.append("clientName", user.name);
    form.append("clientEmail", user.email);
    form.append("clientPhone", user.phone || "N/A");
    form.append("address", check.data.address);
    form.append(
      "serviceType",
      mode === "LEAK" ? "IRRIGATION" : serviceType
    );
    form.append("description", check.data.description);

    if (photo) {
      form.append("images", {
        uri: photo.uri,
        name: photo.fileName || "evidence.jpg",
        type: photo.mimeType || "image/jpeg",
      } as unknown as Blob);
    }

    try {
      await api.createQuote(token, form);
      setMessage(
        mode === "LEAK"
          ? "Fuga reportada. Un técnico te contactará pronto."
          : "Solicitud enviada correctamente."
      );
      setDescription("");
      setPhoto(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      title="Solicitar servicio"
      subtitle="Pide una visita o reporta una fuga en un aspersor con foto."
    >
      <View className="mb-4 flex-row gap-2">
        {(
          [
            ["SERVICE", "Servicio"],
            ["LEAK", "Reportar fuga"],
          ] as const
        ).map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => setMode(value)}
            className="flex-1 border px-3 py-3"
            style={{
              borderColor: mode === value ? colors.accent : colors.border,
              backgroundColor: mode === value ? colors.white : colors.ice,
            }}
          >
            <Text
              className="text-center text-sm font-medium"
              style={{ color: mode === value ? colors.primary : colors.slate }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Card>
        {mode === "SERVICE" ? (
          <View className="mb-4 flex-row flex-wrap gap-2">
            {(
              [
                ["MAINTENANCE", "Poda"],
                ["IRRIGATION", "Riego"],
                ["LANDSCAPING", "Paisajismo"],
              ] as const
            ).map(([value, label]) => (
              <Pressable
                key={value}
                onPress={() => setServiceType(value)}
                className="border px-3 py-2"
                style={{
                  borderColor:
                    serviceType === value ? colors.accent : colors.border,
                }}
              >
                <Text className="text-xs text-carbon">{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text className="mb-1.5 text-sm text-slate">Dirección</Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          className="border px-3 py-2.5 text-sm text-carbon"
          style={{
            borderColor: fieldErrors.address ? "#dc2626" : colors.border,
          }}
          placeholderTextColor={colors.slate}
        />
        {fieldErrors.address ? (
          <Text className="mt-1 text-xs text-red-700">
            {fieldErrors.address}
          </Text>
        ) : null}

        <Text className="mb-1.5 mt-4 text-sm text-slate">Descripción</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          className="min-h-[96px] border px-3 py-2.5 text-sm text-carbon"
          style={{
            borderColor: fieldErrors.description ? "#dc2626" : colors.border,
          }}
          placeholder={
            mode === "LEAK"
              ? "Ej. Aspersor zona frontal goteando"
              : "Describe lo que necesitas"
          }
          placeholderTextColor={colors.slate}
          textAlignVertical="top"
        />
        {fieldErrors.description ? (
          <Text className="mt-1 text-xs text-red-700">
            {fieldErrors.description}
          </Text>
        ) : null}

        <View className="mt-4">
          <Button
            label={photo ? "Cambiar foto" : "Tomar / elegir foto"}
            variant="outline"
            onPress={pickPhoto}
          />
        </View>
        {photo ? (
          <Image
            source={{ uri: photo.uri }}
            className="mt-3 h-40 w-full"
            resizeMode="cover"
          />
        ) : null}

        {error ? (
          <Text className="mt-3 text-sm text-red-700">{error}</Text>
        ) : null}
        {message ? (
          <Text className="mt-3 text-sm text-primary">{message}</Text>
        ) : null}

        <View className="mt-4">
          <Button
            label="Enviar"
            variant="accent"
            onPress={submit}
            loading={loading}
          />
        </View>
      </Card>
    </Screen>
  );
}
