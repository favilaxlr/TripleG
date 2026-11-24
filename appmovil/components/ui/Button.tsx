import { ActivityIndicator, Pressable, Text } from "react-native";
import { colors } from "@/constants/theme";

type Variant = "primary" | "accent" | "outline";

const styles: Record<Variant, { bg: string; text: string; border: string }> = {
  primary: { bg: colors.primary, text: colors.white, border: colors.primary },
  accent: { bg: colors.accent, text: colors.white, border: colors.accent },
  outline: { bg: colors.white, text: colors.primary, border: colors.border },
};

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
}) {
  const s = styles[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className="items-center justify-center px-4 py-3"
      style={{
        backgroundColor: s.bg,
        borderWidth: 1,
        borderColor: s.border,
        opacity: disabled || loading ? 0.5 : 1,
      }}
    >
      {loading ? (
        <ActivityIndicator color={s.text} />
      ) : (
        <Text style={{ color: s.text }} className="text-sm font-medium">
          {label}
        </Text>
      )}
    </Pressable>
  );
}
