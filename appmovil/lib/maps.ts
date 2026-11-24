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
