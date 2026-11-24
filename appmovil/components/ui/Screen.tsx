import { ReactElement, ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function Screen({
  children,
  title,
  subtitle,
  scroll = true,
  refreshControl,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  scroll?: boolean;
  refreshControl?: ReactElement;
}) {
  const body = (
    <View className="px-5 pb-10 pt-2">
      {title ? (
        <Text className="text-2xl font-semibold text-primary">{title}</Text>
      ) : null}
      {subtitle ? (
        <Text className="mt-1 text-sm leading-5 text-slate">{subtitle}</Text>
      ) : null}
      <View className={title || subtitle ? "mt-6" : ""}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-ice" edges={["bottom"]}>
      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {body}
        </ScrollView>
      ) : (
        <View className="flex-1">{body}</View>
      )}
    </SafeAreaView>
  );
}
