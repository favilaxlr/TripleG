import { Redirect } from "expo-router";
import { useAuth } from "@/lib/auth";

export default function Index() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  if (user.role === "CLIENT") return <Redirect href="/(client)" />;
  if (user.role === "TECH") return <Redirect href="/(tech)" />;
  return <Redirect href="/admin-notice" />;
}
