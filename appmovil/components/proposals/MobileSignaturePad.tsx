import { useMemo, useRef, useState } from "react";
import {
  PanResponder,
  Pressable,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { Button } from "@/components/ui/Button";
import { colors } from "@/constants/theme";
import {
  signProposalSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";

const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function encodeUtf8Base64(str: string): string {
  const utf8 = unescape(encodeURIComponent(str));
  let out = "";
  let i = 0;
  while (i < utf8.length) {
    const c1 = utf8.charCodeAt(i++);
    const c2 = i < utf8.length ? utf8.charCodeAt(i++) : NaN;
    const c3 = i < utf8.length ? utf8.charCodeAt(i++) : NaN;
    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (Number.isNaN(c2) ? 0 : c2 >> 4);
    const e3 = Number.isNaN(c2)
      ? 64
      : ((c2 & 15) << 2) | (Number.isNaN(c3) ? 0 : c3 >> 6);
    const e4 = Number.isNaN(c3) ? 64 : c3 & 63;
    out +=
      BASE64_CHARS.charAt(e1) +
      BASE64_CHARS.charAt(e2) +
      (e3 === 64 ? "=" : BASE64_CHARS.charAt(e3)) +
      (e4 === 64 ? "=" : BASE64_CHARS.charAt(e4));
  }
  return out;
}

export type MobileSignatureResult = {
  method: "DRAW" | "TYPED";
  typedName: string;
  signatureDataUrl?: string;
  acceptedTerms: true;
};

type Props = {
  defaultName?: string;
  totalLabel: string;
  loading?: boolean;
  onCancel?: () => void;
  onSubmit: (result: MobileSignatureResult) => Promise<void> | void;
};

export function MobileSignaturePad({
  defaultName = "",
  totalLabel,
  loading = false,
  onCancel,
  onSubmit,
}: Props) {
  const [method, setMethod] = useState<"DRAW" | "TYPED">("DRAW");
  const [typedName, setTypedName] = useState(defaultName);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [paths, setPaths] = useState<string[]>([]);
  const [activePath, setActivePath] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const currentRef = useRef("");

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt: GestureResponderEvent) => {
          const { locationX, locationY } = evt.nativeEvent;
          const start = `M ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
          currentRef.current = start;
          setActivePath(start);
        },
        onPanResponderMove: (evt: GestureResponderEvent) => {
          const { locationX, locationY } = evt.nativeEvent;
          const next = `${currentRef.current} L ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
          currentRef.current = next;
          setActivePath(next);
        },
        onPanResponderRelease: () => {
          if (currentRef.current) {
            const committed = currentRef.current;
            setPaths((prev) => [...prev, committed]);
            currentRef.current = "";
            setActivePath("");
          }
        },
      }),
    []
  );

  function clearCanvas() {
    currentRef.current = "";
    setActivePath("");
    setPaths([]);
  }

  function buildSvgDataUrl(): string {
    const all = activePath ? [...paths, activePath] : paths;
    const pathNodes = all
      .map(
        (d) =>
          `<path d="${d}" fill="none" stroke="#0B3B24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />`
      )
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 160" width="360" height="160"><rect width="360" height="160" fill="#FFFFFF"/>${pathNodes}</svg>`;
    return `data:image/svg+xml;base64,${encodeUtf8Base64(svg)}`;
  }

  async function handleConfirm() {
    const hasStroke = paths.length > 0 || activePath.length > 0;
    const check = validateWithSchema(signProposalSchema, {
      method,
      typedName,
      acceptedTerms,
      hasStroke,
    });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }
    setFieldErrors({});
    await onSubmit({
      method,
      typedName: check.data.typedName,
      signatureDataUrl: method === "DRAW" ? buildSvgDataUrl() : undefined,
      acceptedTerms: true,
    });
  }

  return (
    <View className="mt-3 border border-border bg-ice p-3">
      {/* Mode Switcher */}
      <View className="mb-3 flex-row border border-border bg-white p-1">
        {(
          [
            ["DRAW", "Firmar con dedo"],
            ["TYPED", "Escribir nombre"],
          ] as const
        ).map(([val, label]) => (
          <Pressable
            key={val}
            onPress={() => {
              setMethod(val);
              setFieldErrors({});
            }}
            className="flex-1 py-2"
            style={{
              backgroundColor: method === val ? colors.primary : "transparent",
            }}
          >
            <Text
              className="text-center text-xs font-semibold"
              style={{ color: method === val ? colors.white : colors.slate }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Signer Full Name */}
      <Text className="mb-1 text-xs font-medium text-slate">
        Nombre completo del firmante *
      </Text>
      <TextInput
        value={typedName}
        onChangeText={setTypedName}
        placeholder="Nombre y apellido"
        placeholderTextColor={colors.slate}
        className="border bg-white px-3 py-2 text-sm text-carbon"
        style={{
          borderColor: fieldErrors.typedName ? "#dc2626" : colors.border,
        }}
      />
      {fieldErrors.typedName ? (
        <Text className="mt-1 text-xs text-red-700">
          {fieldErrors.typedName}
        </Text>
      ) : null}

      {/* Signature Area */}
      {method === "DRAW" ? (
        <View className="mt-3">
          <View className="mb-1 flex-row items-center justify-between">
            <Text className="text-xs font-medium text-slate">
              Traza tu firma con el dedo dentro del recuadro
            </Text>
            <Pressable onPress={clearCanvas}>
              <Text className="text-xs font-semibold text-primary">
                Limpiar
              </Text>
            </Pressable>
          </View>
          <View
            {...panResponder.panHandlers}
            style={{
              height: 150,
              backgroundColor: colors.white,
              borderWidth: 1,
              borderColor: fieldErrors.signature ? "#dc2626" : colors.border,
              overflow: "hidden",
            }}
          >
            <Svg width="100%" height="100%">
              {paths.map((d, idx) => (
                <Path
                  key={idx}
                  d={d}
                  fill="none"
                  stroke={colors.primary}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {activePath ? (
                <Path
                  d={activePath}
                  fill="none"
                  stroke={colors.primary}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
            </Svg>
          </View>
          {fieldErrors.signature ? (
            <Text className="mt-1 text-xs text-red-700">
              {fieldErrors.signature}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="mt-3 items-center border border-border bg-white px-4 py-5">
          <Text
            style={{
              fontSize: 22,
              fontStyle: "italic",
              color: colors.primary,
            }}
          >
            {typedName.trim() || "Tu firma aparecerá aquí"}
          </Text>
        </View>
      )}

      {/* Terms Checkbox */}
      <Pressable
        onPress={() => setAcceptedTerms((v) => !v)}
        className="mt-3 flex-row items-start gap-2.5"
      >
        <View
          style={{
            width: 18,
            height: 18,
            marginTop: 2,
            borderWidth: 1,
            borderColor: acceptedTerms ? colors.primary : colors.border,
            backgroundColor: acceptedTerms ? colors.primary : colors.white,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {acceptedTerms ? (
            <Text style={{ color: colors.white, fontSize: 11, fontWeight: "700" }}>
              ✓
            </Text>
          ) : null}
        </View>
        <Text className="flex-1 text-xs leading-4 text-slate">
          Acepto los términos y autorizo el estimado por{" "}
          <Text className="font-semibold text-primary">{totalLabel}</Text> con
          respaldo de fecha/hora y huella de auditoría.
        </Text>
      </Pressable>
      {fieldErrors.acceptedTerms ? (
        <Text className="mt-1 text-xs text-red-700">
          {fieldErrors.acceptedTerms}
        </Text>
      ) : null}

      <View className="mt-4 flex-row gap-2">
        <View className="flex-1">
          <Button
            label="Confirmar y firmar"
            variant="accent"
            loading={loading}
            onPress={handleConfirm}
          />
        </View>
        {onCancel ? (
          <View className="flex-1">
            <Button
              label="Cancelar"
              variant="outline"
              disabled={loading}
              onPress={onCancel}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
