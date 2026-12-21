import { Platform } from "react-native";
import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";

export const TASK = "team2soft-geofence";
const base = Constants.expoConfig?.extra?.baseUrl;
const read = async () => JSON.parse((await AsyncStorage.getItem("shops")) || "{}");
let asked = false;

TaskManager.defineTask(TASK, async ({ data, error }) => {
  if (error || data?.eventType !== Location.GeofencingEventType.Enter) return;
  const slug = data.region.identifier, shops = await read(), key = "seen_" + slug;
  if (Date.now() - Number((await AsyncStorage.getItem(key)) || 0) < 6 * 3600e3) return;
  await AsyncStorage.setItem(key, String(Date.now()));
  await Notifications.scheduleNotificationAsync({
    content: { title: shops[slug]?.name || "team2soft", body: shops[slug]?.msg || "أنت قريب منا! افتح بطاقتك واجمع ختماً جديداً", data: { url: `${base}/s/${slug}` } },
    trigger: null,
  });
});

export async function registerShop(m) {
  const ok = (n, k) => typeof n === "number" && Math.abs(n) <= k;
  if (!/^[a-f0-9]{8}$/.test(m?.slug) || !ok(m.lat, 90) || !ok(m.lng, 180)) return;
  const shops = await read();
  shops[m.slug] = { name: String(m.name).slice(0, 40), lat: m.lat, lng: m.lng, r: Math.max(100, Number(m.radius) || 150), msg: String(m.msg || "").slice(0, 160) };
  await AsyncStorage.setItem("shops", JSON.stringify(shops));
  await sync();
}

export async function sync() {
  const shops = await read(), ids = Object.keys(shops);
  if (!ids.length) return;
  let fg = await Location.getForegroundPermissionsAsync();
  let bg = await Location.getBackgroundPermissionsAsync();
  if ((fg.status !== "granted" || bg.status !== "granted") && !asked) {
    asked = true;
    fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status === "granted") bg = await Location.requestBackgroundPermissionsAsync();
    await Notifications.requestPermissionsAsync();
  }
  if (fg.status !== "granted" || bg.status !== "granted") return;
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("default", { name: "قريب منك", importance: Notifications.AndroidImportance.DEFAULT });
  const regions = ids.slice(0, Platform.OS === "ios" ? 20 : 100).map((id) => ({
    identifier: id, latitude: shops[id].lat, longitude: shops[id].lng, radius: shops[id].r, notifyOnEnter: true, notifyOnExit: false,
  }));
  await Location.startGeofencingAsync(TASK, regions);
}
