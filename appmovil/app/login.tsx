import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import {
  loginSchema,
  registerSchema,
  validateWithSchema,
  type FieldErrors,
} from "@/lib/validations";

const logo = require("../assets/images/logo.png");
const IS_DEV = typeof __DEV__ !== "undefined" && __DEV__;

type AuthMode = "login" | "register";

export default function LoginScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setFieldErrors({});
  }

  function clearField(key: string) {
    if (!fieldErrors[key]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function onLogin() {
    setError(null);
    const check = validateWithSchema(loginSchema, { email, password });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await login(check.data.email, check.data.password);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo iniciar sesión"
      );
    } finally {
      setLoading(false);
    }
  }

  async function onRegister() {
    setError(null);
    const check = validateWithSchema(registerSchema, {
      name,
      email,
      address,
      phone,
      password,
    });
    if (!check.success) {
      setFieldErrors(check.fieldErrors);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await register({
        name: check.data.name,
        email: check.data.email,
        address: check.data.address,
        phone: check.data.phone || undefined,
        password: check.data.password,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar la cuenta"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-ice">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 24,
            paddingVertical: 24,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center">
            <Image
              source={logo}
              style={{ width: 170, height: 136 }}
              resizeMode="contain"
              accessibilityLabel="Triple G Landscaping and Irrigation LLC"
            />
            <Text className="mt-3 text-2xl font-semibold text-primary">
              {mode === "login" ? "Iniciar sesión" : "Registrar una cuenta"}
            </Text>
            <Text className="mt-1 text-center text-sm leading-5 text-slate">
              {mode === "login"
                ? "Un solo acceso para clientes y cuadrillas técnicas."
                : "Crea tu perfil de cliente para agendar y gestionar tu jardín."}
            </Text>
          </View>

          <View className="mt-6 border border-border bg-white p-5">
            {mode === "register" ? (
              <>
                <Text className="mb-1.5 text-xs font-medium uppercase tracking-[1px] text-slate">
                  Nombre completo *
                </Text>
                <TextInput
                  value={name}
                  onChangeText={(v) => {
                    setName(v);
                    clearField("name");
                  }}
                  placeholder="Ej. María González"
                  placeholderTextColor={colors.slate}
                  className="border px-3 py-2.5 text-sm text-carbon"
                  style={{
                    borderColor: fieldErrors.name ? "#dc2626" : colors.border,
                  }}
                />
                {fieldErrors.name ? (
                  <Text className="mt-1 text-xs text-red-700">
                    {fieldErrors.name}
                  </Text>
                ) : null}
              </>
            ) : null}

            <Text
              className={`mb-1.5 text-xs font-medium uppercase tracking-[1px] text-slate ${
                mode === "register" ? "mt-3.5" : ""
              }`}
            >
              Correo electrónico *
            </Text>
            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                clearField("email");
              }}
              placeholder="tu@correo.com"
              placeholderTextColor={colors.slate}
              className="border px-3 py-2.5 text-sm text-carbon"
              style={{
                borderColor: fieldErrors.email ? "#dc2626" : colors.border,
              }}
            />
            {fieldErrors.email ? (
              <Text className="mt-1 text-xs text-red-700">
                {fieldErrors.email}
              </Text>
            ) : null}

            {mode === "register" ? (
              <>
                <Text className="mb-1.5 mt-3.5 text-xs font-medium uppercase tracking-[1px] text-slate">
                  Dirección de la propiedad *
                </Text>
                <TextInput
                  value={address}
                  onChangeText={(v) => {
                    setAddress(v);
                    clearField("address");
                  }}
                  placeholder="Calle, número y ciudad"
                  placeholderTextColor={colors.slate}
                  className="border px-3 py-2.5 text-sm text-carbon"
                  style={{
                    borderColor: fieldErrors.address
                      ? "#dc2626"
                      : colors.border,
                  }}
                />
                {fieldErrors.address ? (
                  <Text className="mt-1 text-xs text-red-700">
                    {fieldErrors.address}
                  </Text>
                ) : null}

                <Text className="mb-1.5 mt-3.5 text-xs font-medium uppercase tracking-[1px] text-slate">
                  Teléfono (opcional)
                </Text>
                <TextInput
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={(v) => {
                    setPhone(v);
                    clearField("phone");
                  }}
                  placeholder="+1 (469) 000-0000"
                  placeholderTextColor={colors.slate}
                  className="border px-3 py-2.5 text-sm text-carbon"
                  style={{
                    borderColor: fieldErrors.phone ? "#dc2626" : colors.border,
                  }}
                />
                {fieldErrors.phone ? (
                  <Text className="mt-1 text-xs text-red-700">
                    {fieldErrors.phone}
                  </Text>
                ) : null}
              </>
            ) : null}

            <View className="mb-1.5 mt-3.5 flex-row items-center justify-between">
              <Text className="text-xs font-medium uppercase tracking-[1px] text-slate">
                Contraseña {mode === "register" ? "(mín. 6) *" : "*"}
              </Text>
              <Pressable onPress={() => setShowPassword((v) => !v)}>
                <Text className="text-xs font-medium text-primary">
                  {showPassword ? "Ocultar" : "Mostrar"}
                </Text>
              </Pressable>
            </View>
            <TextInput
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                clearField("password");
              }}
              placeholder="••••••••"
              placeholderTextColor={colors.slate}
              className="border px-3 py-2.5 text-sm text-carbon"
              style={{
                borderColor: fieldErrors.password ? "#dc2626" : colors.border,
              }}
            />
            {fieldErrors.password ? (
              <Text className="mt-1 text-xs text-red-700">
                {fieldErrors.password}
              </Text>
            ) : null}

            {error ? (
              <View className="mt-3 border border-red-200 bg-red-50 px-3 py-2.5">
                <Text className="text-xs text-red-700">{error}</Text>
              </View>
            ) : null}

            {/* Dual Bottom Actions */}
            <View className="mt-5 gap-2.5">
              {mode === "login" ? (
                <>
                  <Button
                    label="Iniciar sesión"
                    variant="accent"
                    onPress={onLogin}
                    loading={loading}
                  />
                  <Button
                    label="Registrar una cuenta"
                    variant="outline"
                    onPress={() => switchMode("register")}
                    disabled={loading}
                  />
                </>
              ) : (
                <>
                  <Button
                    label="Crear cuenta de cliente"
                    variant="accent"
                    onPress={onRegister}
                    loading={loading}
                  />
                  <Button
                    label="Ya tengo cuenta · Iniciar sesión"
                    variant="outline"
                    onPress={() => switchMode("login")}
                    disabled={loading}
                  />
                </>
              )}
            </View>
          </View>

          {IS_DEV ? (
            <Text className="mt-4 text-center text-[11px] leading-5 text-slate">
              Dev seed: tech@tripleg.com / Tech123! · client@tripleg.com /
              Client123!
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
