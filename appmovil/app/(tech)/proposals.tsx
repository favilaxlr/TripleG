import { useCallback, useState } from "react";
import { Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  MobileSignaturePad,
  type MobileSignatureResult,
} from "@/components/proposals/MobileSignaturePad";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { colors } from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Proposal, ServiceCategory } from "@/lib/types";
import {
  createProposalSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";

function formatMoney(n: number) {
  return `$${n.toFixed(2)}`;
}

export default function TechProposalsScreen() {
  const { token } = useAuth();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // New proposal form fields
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [address, setAddress] = useState("");
  const [serviceType, setServiceType] =
    useState<ServiceCategory>("MAINTENANCE");
  const [title, setTitle] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [taxRate, setTaxRate] = useState("8.25");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.listProposals(token);
      setProposals(res.proposals);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar propuestas"
      );
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const previewSubtotal =
    (Number(quantity) || 0) * (Number(unitPrice) || 0);
  const previewTax =
    previewSubtotal * ((Number(taxRate) || 0) / 100);
  const previewTotal = previewSubtotal + previewTax;

  async function handleCreate() {
    if (!token) return;
    setError(null);
    setMessage(null);
    const check = validateWithSchema(createProposalSchema, {
      clientName,
      clientEmail,
      address,
      title,
      itemDescription,
      quantity,
      unitPrice,
      taxRate,
    });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      setError(check.firstError);
      return;
    }
    setFieldErrors({});
    setBusy(true);
    try {
      const { proposal } = await api.createProposal(token, {
        clientName: check.data.clientName,
        clientEmail: check.data.clientEmail,
        address: check.data.address,
        serviceType,
        title: check.data.title,
        items: [
          {
            description: check.data.itemDescription,
            quantity: check.data.quantity,
            unitPrice: check.data.unitPrice,
          },
        ],
        taxRate: check.data.taxRate,
        sendImmediately: true,
      });
      setMessage(
        `Propuesta ${proposal.proposalNumber} creada y lista para firmar.`
      );
      setShowForm(false);
      setSigningId(proposal._id);
      setClientName("");
      setClientEmail("");
      setAddress("");
      setTitle("");
      setItemDescription("");
      setQuantity("1");
      setUnitPrice("");
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear la propuesta"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSign(p: Proposal, sig: MobileSignatureResult) {
    if (!token) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.signProposal(token, p.publicToken, {
        method: sig.method,
        typedName: sig.typedName,
        signatureDataUrl: sig.signatureDataUrl,
        acceptedTerms: true,
      });
      setSigningId(null);
      setMessage(
        `Contrato ${p.proposalNumber} firmado con respaldo de auditoría.`
      );
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar la firma"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Propuestas en sitio"
      subtitle="Crea estimados claros y cierra contratos con firma en pantalla."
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
      <View className="mb-4">
        <Button
          label={showForm ? "Cerrar formulario" : "+ Nueva propuesta en sitio"}
          variant={showForm ? "outline" : "accent"}
          onPress={() => {
            setShowForm((v) => !v);
            setFieldErrors({});
            setError(null);
          }}
        />
      </View>

      {error ? (
        <View className="mb-3 border border-red-200 bg-red-50 px-3 py-2.5">
          <Text className="text-xs text-red-700">{error}</Text>
        </View>
      ) : null}
      {message ? (
        <View className="mb-3 border border-accent bg-white px-3 py-2.5">
          <Text className="text-xs font-medium text-primary">{message}</Text>
        </View>
      ) : null}

      {showForm ? (
        <View className="mb-4">
          <Card>
            <Text className="text-base font-semibold text-primary">
              Nuevo estimado / contrato
            </Text>

            <View className="mt-3 flex-row gap-2">
              {(
                [
                  ["MAINTENANCE", "Poda"],
                  ["IRRIGATION", "Riego"],
                  ["LANDSCAPING", "Paisajismo"],
                ] as const
              ).map(([val, lbl]) => (
                <Pressable
                  key={val}
                  onPress={() => setServiceType(val)}
                  className="flex-1 border py-2"
                  style={{
                    borderColor:
                      serviceType === val ? colors.accent : colors.border,
                    backgroundColor:
                      serviceType === val ? colors.primary : colors.ice,
                  }}
                >
                  <Text
                    className="text-center text-xs font-medium"
                    style={{
                      color:
                        serviceType === val ? colors.white : colors.carbon,
                    }}
                  >
                    {lbl}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text className="mb-1 mt-3 text-xs text-slate">
              Nombre del cliente *
            </Text>
            <TextInput
              value={clientName}
              onChangeText={setClientName}
              placeholder="Ej. Carlos Mendoza"
              placeholderTextColor={colors.slate}
              className="border px-3 py-2 text-sm text-carbon"
              style={{
                borderColor: fieldErrors.clientName
                  ? "#dc2626"
                  : colors.border,
              }}
            />

            <Text className="mb-1 mt-3 text-xs text-slate">
              Correo del cliente *
            </Text>
            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              value={clientEmail}
              onChangeText={setClientEmail}
              placeholder="cliente@correo.com"
              placeholderTextColor={colors.slate}
              className="border px-3 py-2 text-sm text-carbon"
              style={{
                borderColor: fieldErrors.clientEmail
                  ? "#dc2626"
                  : colors.border,
              }}
            />

            <Text className="mb-1 mt-3 text-xs text-slate">
              Dirección del servicio *
            </Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder="Dirección completa"
              placeholderTextColor={colors.slate}
              className="border px-3 py-2 text-sm text-carbon"
              style={{
                borderColor: fieldErrors.address ? "#dc2626" : colors.border,
              }}
            />

            <Text className="mb-1 mt-3 text-xs text-slate">
              Título del estimado *
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Ej. Reparación de válvulas zona norte"
              placeholderTextColor={colors.slate}
              className="border px-3 py-2 text-sm text-carbon"
              style={{
                borderColor: fieldErrors.title ? "#dc2626" : colors.border,
              }}
            />

            <Text className="mb-1 mt-3 text-xs text-slate">
              Concepto / partida principal *
            </Text>
            <TextInput
              value={itemDescription}
              onChangeText={setItemDescription}
              placeholder="Ej. Cambio de 2 válvulas Rain Bird + calibración"
              placeholderTextColor={colors.slate}
              className="border px-3 py-2 text-sm text-carbon"
              style={{
                borderColor: fieldErrors.itemDescription
                  ? "#dc2626"
                  : colors.border,
              }}
            />

            <View className="mt-3 flex-row gap-2">
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate">Cant.</Text>
                <TextInput
                  keyboardType="numeric"
                  value={quantity}
                  onChangeText={setQuantity}
                  className="border border-border px-3 py-2 text-sm text-carbon"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate">Precio USD *</Text>
                <TextInput
                  keyboardType="decimal-pad"
                  value={unitPrice}
                  onChangeText={setUnitPrice}
                  placeholder="250.00"
                  placeholderTextColor={colors.slate}
                  className="border border-border px-3 py-2 text-sm text-carbon"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-xs text-slate">Imp. %</Text>
                <TextInput
                  keyboardType="decimal-pad"
                  value={taxRate}
                  onChangeText={setTaxRate}
                  className="border border-border px-3 py-2 text-sm text-carbon"
                />
              </View>
            </View>

            <View className="mt-4 flex-row items-center justify-between border-t border-border pt-3">
              <Text className="text-xs font-medium uppercase tracking-[1px] text-slate">
                Total estimado
              </Text>
              <Text className="text-lg font-semibold text-primary">
                {formatMoney(previewTotal)}
              </Text>
            </View>

            <View className="mt-4">
              <Button
                label="Guardar y abrir firma en pantalla"
                variant="accent"
                loading={busy}
                onPress={handleCreate}
              />
            </View>
          </Card>
        </View>
      ) : null}

      {!proposals.length ? (
        <Card>
          <Text className="text-sm text-slate">
            Aún no has creado propuestas en sitio. Usa el botón superior para
            emitir un estimado y que el cliente firme en el momento.
          </Text>
        </Card>
      ) : (
        proposals.map((p) => {
          const canSign = p.status === "SENT" || p.status === "VIEWED";
          return (
            <View key={p._id} className="mb-3">
              <Card>
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-semibold text-slate">
                    {p.proposalNumber} · {p.status}
                  </Text>
                  <Text className="text-base font-semibold text-primary">
                    {formatMoney(p.total)}
                  </Text>
                </View>
                <Text className="mt-1 text-base font-semibold text-primary">
                  {p.title}
                </Text>
                <Text className="mt-0.5 text-xs text-carbon">
                  Cliente: {p.clientName} ({p.clientEmail})
                </Text>
                <Text className="mt-0.5 text-xs text-slate">{p.address}</Text>

                {p.status === "SIGNED" && p.signature ? (
                  <View className="mt-3 border border-accent bg-ice p-2.5">
                    <Text className="text-xs font-semibold text-primary">
                      ✓ Firmado por {p.signature.typedName}
                    </Text>
                    <Text className="mt-0.5 text-[11px] text-slate">
                      Fecha:{" "}
                      {new Date(p.signature.signedAt).toLocaleString("es-US")} ·
                      Método: {p.signature.method}
                    </Text>
                  </View>
                ) : null}

                {canSign && signingId !== p._id ? (
                  <View className="mt-3">
                    <Button
                      label="Firmar contrato en pantalla ahora"
                      variant="accent"
                      onPress={() => setSigningId(p._id)}
                    />
                  </View>
                ) : null}

                {signingId === p._id ? (
                  <MobileSignaturePad
                    defaultName={p.clientName}
                    totalLabel={formatMoney(p.total)}
                    loading={busy}
                    onCancel={() => setSigningId(null)}
                    onSubmit={(sig) => handleSign(p, sig)}
                  />
                ) : null}
              </Card>
            </View>
          );
        })
      )}
    </Screen>
  );
}
