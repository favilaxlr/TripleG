import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth";
import { colors } from "@/constants/theme";

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("tech@tripleg.com");
  const [password, setPassword] = useState("Tech123!");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-ice">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 justify-center px-6"
      >
        <Text className="text-sm font-semibold tracking-[4px] text-primary">
          TRIPLE G
        </Text>
        <Text className="mt-3 text-3xl font-semibold text-primary">
          Acceso móvil
        </Text>
        <Text className="mt-2 text-sm leading-5 text-slate">
          Clientes y técnicos usan la misma app. El rol define la interfaz.
        </Text>

        <View className="mt-8 border border-border bg-white p-5">
          <Text className="mb-1.5 text-sm text-slate">Email</Text>
          <TextInput
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            className="border border-border px-3 py-2.5 text-sm text-carbon"
            placeholderTextColor={colors.slate}
          />
          <Text className="mb-1.5 mt-4 text-sm text-slate">Password</Text>
          <TextInput
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            className="border border-border px-3 py-2.5 text-sm text-carbon"
            placeholderTextColor={colors.slate}
          />
          {error ? (
            <Text className="mt-3 text-sm text-red-700">{error}</Text>
          ) : null}
          <View className="mt-5">
            <Button
              label="Entrar"
              variant="accent"
              onPress={onSubmit}
              loading={loading}
            />
          </View>
        </View>

        <Text className="mt-4 text-xs leading-5 text-slate">
          Seed: client@tripleg.com / Client123! · tech@tripleg.com / Tech123!
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
