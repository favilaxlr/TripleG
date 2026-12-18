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
      title="Maintenance plan"
      subtitle="Manage your recurring garden and irrigation coverage."
    >
      <Card>
        <Text className="text-xs uppercase tracking-[2px] text-slate">
          Current plan
        </Text>
        <Text className="mt-2 text-2xl font-semibold text-primary">
          Professional
        </Text>
        <Text className="mt-2 text-sm leading-5 text-slate">
          2 visits / month · irrigation adjustment · photo report · priority
          response. Property: {user?.address || "no address on file"}.
        </Text>
      </Card>

      <View className="mt-4">
        <Card>
          <Text className="text-sm font-medium text-primary">
            Next included visit
          </Text>
          {nextVisit ? (
            <>
              <Text className="mt-2 text-sm text-carbon">
                {nextVisit.title || "Maintenance visit"}
              </Text>
              <Text className="mt-1 text-sm text-slate">
                {nextVisit.scheduledDate
                  ? new Date(nextVisit.scheduledDate).toLocaleString("en-US")
                  : "To be scheduled"}
              </Text>
            </>
          ) : (
            <Text className="mt-2 text-sm text-slate">
              There are no pending visits in this cycle.
            </Text>
          )}
        </Card>
      </View>

      <View className="mt-4">
        <Card>
          <Text className="text-sm font-medium text-primary">
            Saved payment methods
          </Text>
          {cards.length > 0 ? (
            cards.map((c) => (
              <Text
                key={c.paymentMethodId}
                className="mt-2 border-t border-border pt-2 text-sm text-carbon"
              >
                {c.brand.toUpperCase()} •••• {c.last4} · Expires{" "}
                {String(c.expMonth).padStart(2, "0")}/{c.expYear}
                {c.isDefault ? " (Default)" : ""}
              </Text>
            ))
          ) : (
            <Text className="mt-2 text-sm text-slate">
              No saved cards. Register a card securely from
              the web portal at /portal.
            </Text>
          )}
        </Card>
      </View>

      <View className="mt-4">
        <Card>
          <Text className="text-sm font-medium text-primary">Includes</Text>
          {[
            "Bed pruning and cleanup",
            "Sprinkler inspection",
            "Controller adjustment",
            "Before / After gallery in the app",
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
