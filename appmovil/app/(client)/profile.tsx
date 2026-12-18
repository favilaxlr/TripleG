import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { colors } from "@/constants/theme";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { SavedPaymentMethod } from "@/lib/types";
import {
  sandboxCardSchema,
  updateProfileSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";

function detectBrand(digits: string): string {
  if (/^4/.test(digits)) return "visa";
  if (/^5[1-5]/.test(digits)) return "mastercard";
  if (/^3[47]/.test(digits)) return "amex";
  if (/^6/.test(digits)) return "discover";
  return "card";
}

export default function ClientProfileScreen() {
  const { user, token, setUser, logout } = useAuth();

  // Profile edit state
  const [name, setName] = useState(user?.name || "");
  const [address, setAddress] = useState(user?.address || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Payment methods state
  const [methods, setMethods] = useState<SavedPaymentMethod[]>([]);
  const [paymentMode, setPaymentMode] = useState("sandbox");
  const [showAddCard, setShowAddCard] = useState(false);
  const [holderName, setHolderName] = useState(user?.name || "");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cardErrors, setCardErrors] = useState<FieldErrors>({});
  const [cardBusy, setCardBusy] = useState(false);
  const [cardMsg, setCardMsg] = useState<string | null>(null);
  const [cardErr, setCardErr] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setAddress(user.address || "");
      setPhone(user.phone || "");
      if (!holderName) setHolderName(user.name || "");
    }
  }, [user]);

  const loadPayments = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.listPaymentMethods(token);
      setMethods(res.methods);
      setPaymentMode(res.mode);
    } catch {
      // ignore
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      loadPayments();
    }, [loadPayments])
  );

  async function saveProfile() {
    if (!token) return;
    setProfileErr(null);
    setProfileMsg(null);
    const check = validateWithSchema(updateProfileSchema, {
      name,
      address,
      phone,
    });
    if (!check.success) {
      setProfileErrors(check.fieldErrors);
      setProfileErr(check.firstError);
      return;
    }
    setProfileErrors({});
    setSavingProfile(true);
    try {
      const { user: updated } = await api.updateProfile(token, {
        name: check.data.name,
        address: check.data.address,
        phone: check.data.phone || "",
      });
      await setUser(updated);
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(
        err instanceof Error ? err.message : "Could not update profile"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function addCard() {
    if (!token) return;
    setCardErr(null);
    setCardMsg(null);
    const check = validateWithSchema(sandboxCardSchema, {
      holderName,
      cardNumber,
      expiry,
    });
    if (!check.success) {
      setCardErrors(check.fieldErrors);
      setCardErr(check.firstError);
      return;
    }
    setCardErrors({});
    setCardBusy(true);
    try {
      const digits = check.data.cardNumber;
      const match = check.data.expiry.match(/^(\d{2})\s*\/\s*(\d{2,4})$/)!;
      const expMonth = Number(match[1]);
      const rawYear = Number(match[2]);
      const expYear = rawYear < 100 ? 2000 + rawYear : rawYear;

      await api.createSetupIntent(token);
      const res = await api.confirmPaymentMethod(token, {
        brand: detectBrand(digits),
        last4: digits.slice(-4),
        expMonth,
        expYear,
        holderName: check.data.holderName,
        setDefault: methods.length === 0,
      });
      setMethods(res.methods);
      setCardNumber("");
      setExpiry("");
      setShowAddCard(false);
      setCardMsg("Card saved securely (tokenized).");
    } catch (err) {
      setCardErr(
        err instanceof Error ? err.message : "Could not save the card"
      );
    } finally {
      setCardBusy(false);
    }
  }

  async function makeDefault(paymentMethodId: string) {
    if (!token) return;
    setCardBusy(true);
    try {
      const res = await api.setDefaultPaymentMethod(token, paymentMethodId);
      setMethods(res.methods);
    } catch (err) {
      setCardErr(err instanceof Error ? err.message : "Could not update");
    } finally {
      setCardBusy(false);
    }
  }

  async function removeCard(paymentMethodId: string) {
    if (!token) return;
    setCardBusy(true);
    try {
      const res = await api.deletePaymentMethod(token, paymentMethodId);
      setMethods(res.methods);
    } catch (err) {
      setCardErr(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setCardBusy(false);
    }
  }

  const initials = (user?.name || "CL")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <Screen
      title="My profile and payments"
      subtitle="Update your details and manage tokenized cards."
    >
      {/* Identity Header */}
      <Card>
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center bg-primary">
            <Text className="text-base font-semibold text-white">
              {initials}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-base font-semibold text-primary">
              {user?.name || "Client"}
            </Text>
            <Text className="text-xs text-slate">{user?.email}</Text>
          </View>
        </View>

        <Text className="mb-1 mt-4 text-xs text-slate">Full name *</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          className="border px-3 py-2 text-sm text-carbon"
          style={{
            borderColor: profileErrors.name ? "#dc2626" : colors.border,
          }}
        />
        {profileErrors.name ? (
          <Text className="mt-1 text-xs text-red-700">
            {profileErrors.name}
          </Text>
        ) : null}

        <Text className="mb-1 mt-3 text-xs text-slate">
          Property address *
        </Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          className="border px-3 py-2 text-sm text-carbon"
          style={{
            borderColor: profileErrors.address ? "#dc2626" : colors.border,
          }}
        />
        {profileErrors.address ? (
          <Text className="mt-1 text-xs text-red-700">
            {profileErrors.address}
          </Text>
        ) : null}

        <Text className="mb-1 mt-3 text-xs text-slate">Phone</Text>
        <TextInput
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          placeholder="+1 (469) 000-0000"
          placeholderTextColor={colors.slate}
          className="border px-3 py-2 text-sm text-carbon"
          style={{
            borderColor: profileErrors.phone ? "#dc2626" : colors.border,
          }}
        />
        {profileErrors.phone ? (
          <Text className="mt-1 text-xs text-red-700">
            {profileErrors.phone}
          </Text>
        ) : null}

        {profileErr ? (
          <Text className="mt-2.5 text-xs text-red-700">{profileErr}</Text>
        ) : null}
        {profileMsg ? (
          <Text className="mt-2.5 text-xs font-medium text-primary">
            {profileMsg}
          </Text>
        ) : null}

        <View className="mt-4">
          <Button
            label="Save profile"
            variant="accent"
            loading={savingProfile}
            onPress={saveProfile}
          />
        </View>
      </Card>

      {/* Tokenized Payment Methods */}
      <View className="mt-4">
        <Card>
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="text-xs uppercase tracking-[2px] text-slate">
                Saved cards
              </Text>
              <Text className="mt-0.5 text-[11px] text-slate">
                PCI tokenization ({paymentMode}) · raw card data is not stored
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setShowAddCard((v) => !v);
                setCardErrors({});
                setCardErr(null);
              }}
              className="border border-primary bg-primary px-3 py-1.5"
            >
              <Text className="text-xs font-semibold text-white">
                {showAddCard ? "Close" : "+ Add"}
              </Text>
            </Pressable>
          </View>

          {cardErr ? (
            <Text className="mt-2.5 text-xs text-red-700">{cardErr}</Text>
          ) : null}
          {cardMsg ? (
            <Text className="mt-2.5 text-xs font-medium text-primary">
              {cardMsg}
            </Text>
          ) : null}

          {showAddCard ? (
            <View className="mt-3 border border-border bg-ice p-3">
              <Text className="mb-1 text-xs text-slate">
                Cardholder name *
              </Text>
              <TextInput
                value={holderName}
                onChangeText={setHolderName}
                className="border bg-white px-3 py-2 text-sm text-carbon"
                style={{
                  borderColor: cardErrors.holderName
                    ? "#dc2626"
                    : colors.border,
                }}
              />
              {cardErrors.holderName ? (
                <Text className="mt-1 text-xs text-red-700">
                  {cardErrors.holderName}
                </Text>
              ) : null}

              <Text className="mb-1 mt-3 text-xs text-slate">
                Card number (only last 4 are saved) *
              </Text>
              <TextInput
                keyboardType="number-pad"
                value={cardNumber}
                onChangeText={setCardNumber}
                placeholder="4242 4242 4242 4242"
                placeholderTextColor={colors.slate}
                maxLength={19}
                className="border bg-white px-3 py-2 text-sm text-carbon"
                style={{
                  borderColor: cardErrors.cardNumber
                    ? "#dc2626"
                    : colors.border,
                }}
              />
              {cardErrors.cardNumber ? (
                <Text className="mt-1 text-xs text-red-700">
                  {cardErrors.cardNumber}
                </Text>
              ) : null}

              <Text className="mb-1 mt-3 text-xs text-slate">
                Expiration (MM/YY) *
              </Text>
              <TextInput
                value={expiry}
                onChangeText={setExpiry}
                placeholder="12/28"
                placeholderTextColor={colors.slate}
                maxLength={7}
                className="border bg-white px-3 py-2 text-sm text-carbon"
                style={{
                  borderColor: cardErrors.expiry ? "#dc2626" : colors.border,
                }}
              />
              {cardErrors.expiry ? (
                <Text className="mt-1 text-xs text-red-700">
                  {cardErrors.expiry}
                </Text>
              ) : null}

              <View className="mt-3">
                <Button
                  label="Save tokenized card"
                  variant="accent"
                  loading={cardBusy}
                  onPress={addCard}
                />
              </View>
            </View>
          ) : null}

          {methods.length === 0 ? (
            <Text className="mt-3 text-sm text-slate">
              You have no saved cards yet. Add one to speed up your
              service payments.
            </Text>
          ) : (
            methods.map((m) => (
              <View
                key={m.paymentMethodId}
                className="mt-3 border-t border-border pt-3"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-semibold text-primary">
                    {m.brand.toUpperCase()} •••• {m.last4}
                  </Text>
                  {m.isDefault ? (
                    <Text className="text-xs font-semibold text-accent">
                      Default
                    </Text>
                  ) : null}
                </View>
                <Text className="mt-0.5 text-xs text-slate">
                  Expires {String(m.expMonth).padStart(2, "0")}/{m.expYear}
                  {m.holderName ? ` · ${m.holderName}` : ""}
                </Text>
                <View className="mt-2 flex-row gap-2">
                  {!m.isDefault ? (
                    <Pressable
                      disabled={cardBusy}
                      onPress={() => makeDefault(m.paymentMethodId)}
                      className="border border-border bg-ice px-2.5 py-1.5"
                    >
                      <Text className="text-xs font-medium text-primary">
                        Set as default
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    disabled={cardBusy}
                    onPress={() => removeCard(m.paymentMethodId)}
                    className="border border-red-200 bg-red-50 px-2.5 py-1.5"
                  >
                    <Text className="text-xs font-medium text-red-700">
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </Card>
      </View>

      <View className="mt-6">
        <Button label="Sign out" variant="outline" onPress={logout} />
      </View>
    </Screen>
  );
}
