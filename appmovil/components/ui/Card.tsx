import { ReactNode } from "react";
import { View } from "react-native";

export function Card({ children }: { children: ReactNode }) {
  return (
    <View className="border border-border bg-white p-4">{children}</View>
  );
}
