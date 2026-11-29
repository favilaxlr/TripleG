import { useCallback, useState } from "react";
import { RefreshControl, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  MobileSignaturePad,
  type MobileSignatureResult,
} from "@/components/proposals/MobileSignaturePad";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Proposal, WorkOrder } from "@/lib/types";

export default function ClientHomeScreen() {
  const { token, user } = useAuth();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [signingBusy, setSigningBusy] = useState(false);
  const [signFeedback, setSignFeedback] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [woRes, propRes] = await Promise.all([
        api.listWorkOrders(token),
        api.listProposals(token).catch(() => ({ proposals: [] as Proposal[] })),
      ]);
      setOrders(woRes.workOrders);
      setProposals(propRes.proposals);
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

  async function submitSignature(
    proposal: Proposal,
    sig: MobileSignatureResult
  ) {
    if (!token) return;
    setSigningBusy(true);
    setSignFeedback(null);
    setError(null);
    try {
      await api.signProposal(token, proposal.publicToken, {
        method: sig.method,
        typedName: sig.typedName,
        signatureDataUrl: sig.signatureDataUrl,
        acceptedTerms: true,
      });
      setSigningId(null);
      setSignFeedback(
        `Propuesta ${proposal.proposalNumber} firmada correctamente con respaldo de auditoría.`
      );
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo firmar la propuesta"
      );
    } finally {
      setSigningBusy(false);
    }
  }

  const nextVisit = orders.find((o) => o.status !== "COMPLETED");
  const pendingProposals = proposals.filter(
    (p) => p.status === "SENT" || p.status === "VIEWED"
  );
  const signedProposals = proposals.filter((p) => p.status === "SIGNED");

  return (
    <Screen
      title={`Hola, ${user?.name?.split(" ")[0] || "Cliente"}`}
      subtitle="Estado actual de tus servicios, contratos y próximas visitas."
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
      {error ? (
        <View className="mb-3 border border-red-200 bg-red-50 px-3 py-2.5">
          <Text className="text-xs text-red-700">{error}</Text>
        </View>
      ) : null}
      {signFeedback ? (
        <View className="mb-3 border border-accent bg-white px-3 py-2.5">
          <Text className="text-xs font-medium text-primary">
            {signFeedback}
          </Text>
        </View>
      ) : null}

      <Card>
        <Text className="text-xs uppercase tracking-[2px] text-slate">
          Próxima visita
        </Text>
        {nextVisit ? (
          <>
            <Text className="mt-2 text-lg font-semibold text-primary">
              {nextVisit.title || "Mantenimiento programado"}
            </Text>
            <Text className="mt-1 text-sm text-carbon">
              Estado: {nextVisit.status}
            </Text>
            {nextVisit.scheduledDate ? (
              <Text className="mt-1 text-sm text-slate">
                {new Date(nextVisit.scheduledDate).toLocaleString("es-US")}
              </Text>
            ) : null}
          </>
        ) : (
          <Text className="mt-2 text-sm text-slate">
            No tienes visitas pendientes por ahora.
          </Text>
        )}
      </Card>

      {pendingProposals.length > 0 ? (
        <View className="mt-4">
          <Card>
            <Text className="text-xs uppercase tracking-[2px] text-accent">
              Propuestas por firmar ({pendingProposals.length})
            </Text>
            {pendingProposals.map((p) => (
              <View
                key={p._id}
                className="mt-3 border-t border-border pt-3"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-semibold text-primary">
                    {p.title}
                  </Text>
                  <Text className="text-sm font-semibold text-primary">
                    ${p.total.toFixed(2)}
                  </Text>
                </View>
                <Text className="mt-0.5 text-xs text-slate">
                  Folio {p.proposalNumber} · {p.address}
                </Text>

                {signingId === p._id ? (
                  <MobileSignaturePad
                    defaultName={user?.name || p.clientName}
                    totalLabel={`$${p.total.toFixed(2)}`}
                    loading={signingBusy}
                    onCancel={() => setSigningId(null)}
                    onSubmit={(sig) => submitSignature(p, sig)}
                  />
                ) : (
                  <View className="mt-2.5">
                    <Button
                      label="Revisar y firmar con dedo"
                      variant="accent"
                      onPress={() => setSigningId(p._id)}
                    />
                  </View>
                )}
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {signedProposals.length > 0 ? (
        <View className="mt-4">
          <Card>
            <Text className="text-xs uppercase tracking-[2px] text-slate">
              Contratos firmados
            </Text>
            {signedProposals.slice(0, 3).map((p) => (
              <View
                key={p._id}
                className="mt-2.5 border-t border-border pt-2.5"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-medium text-primary">
                    {p.proposalNumber} · {p.title}
                  </Text>
                  <Text className="text-xs font-semibold text-accent">
                    ${p.total.toFixed(2)}
                  </Text>
                </View>
                {p.signature ? (
                  <Text className="mt-0.5 text-[11px] text-slate">
                    Firmado por {p.signature.typedName} ·{" "}
                    {new Date(p.signature.signedAt).toLocaleString("es-US")}
                  </Text>
                ) : null}
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View className="mt-4">
        <Card>
          <Text className="text-xs uppercase tracking-[2px] text-slate">
            Historial reciente
          </Text>
          {orders.slice(0, 4).map((o) => (
            <View
              key={o._id}
              className="mt-3 border-t border-border pt-3"
            >
              <Text className="text-sm font-medium text-primary">
                {o.title || "Visita"}
              </Text>
              <Text className="text-xs text-slate">
                {o.status} ·{" "}
                {new Date(o.scheduledDate || o.createdAt).toLocaleDateString(
                  "es-US"
                )}
              </Text>
            </View>
          ))}
          {!orders.length ? (
            <Text className="mt-2 text-sm text-slate">Sin visitas aún.</Text>
          ) : null}
        </Card>
      </View>
    </Screen>
  );
}
