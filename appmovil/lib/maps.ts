import { Linking, Platform } from "react-native";

export async function openInMaps(address: string) {
  const query = encodeURIComponent(address);
  const google = Platform.select({
    ios: `http://maps.apple.com/?q=${query}`,
    android: `geo:0,0?q=${query}`,
    default: `https://www.google.com/maps/search/?api=1&query=${query}`,
  })!;
  await Linking.openURL(google);
}

export async function openInWaze(address: string) {
  const query = encodeURIComponent(address);
  const url = `https://waze.com/ul?q=${query}&navigate=yes`;
  await Linking.openURL(url);
}

export async function callPhone(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, "");
  if (!cleaned) return;
  await Linking.openURL(`tel:${cleaned}`);
}

export async function openWhatsAppEnCamino(
  phone: string,
  clientName?: string,
  serviceTitle?: string
) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return;
  const greeting = clientName ? `Hi ${clientName.split(" ")[0]}` : "Hi";
  const job = serviceTitle ? ` for your ${serviceTitle} service` : "";
  const text = encodeURIComponent(
    `${greeting}, this is the Triple G Landscaping technical team. We are on the way${job}.`
  );
  await Linking.openURL(`https://wa.me/${digits}?text=${text}`);
}
