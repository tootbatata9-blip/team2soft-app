import { useEffect, useRef, useState } from "react";
import { BackHandler, Linking, Pressable, Text } from "react-native";
import Scanner from "./Scanner";
import { WebView } from "react-native-webview";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { registerShop, sync } from "./geo";

const base = Constants.expoConfig.extra.baseUrl, host = new URL(base).host;
const mine = (u) => { try { return new URL(u).host === host; } catch { return false; } };
const inject = `window.Android={registerShop:function(a,b,c,d,e,f){window.ReactNativeWebView.postMessage(JSON.stringify({slug:a,name:b,lat:c,lng:d,radius:e,msg:f}))},enablePush:function(ask){window.ReactNativeWebView.postMessage(JSON.stringify({type:"push",ask:ask}))}};true;`;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

// يطلب الإذن (عند ask فقط) ويرجع رمز FCM للجهاز، أو نصاً فارغاً
async function pushToken(ask) {
  try {
    await Notifications.setNotificationChannelAsync("offers", { name: "عروض المتاجر", importance: Notifications.AndroidImportance.HIGH });
    let p = await Notifications.getPermissionsAsync();
    if (!p.granted && ask) p = await Notifications.requestPermissionsAsync();
    return p.granted ? (await Notifications.getDevicePushTokenAsync()).data : "";
  } catch (e) { console.warn(e); return ""; }
}

export default function App() {
  const [page, setPage] = useState(null), [scan, setScan] = useState(false);
  const web = useRef(null), canBack = useRef(false);
  const open = (u) => setPage({ u, k: Date.now() });

  useEffect(() => {
    (async () => {
      const first = await Linking.getInitialURL(), last = await AsyncStorage.getItem("last");
      open(first && mine(first) ? first : last || base);
      sync();
    })();
    const l = Linking.addEventListener("url", ({ url }) => mine(url) && open(url));
    // الرابط قد يكون نسبياً (/s/متجر)، ومكانه يختلف حسب حالة التطبيق عند وصول الإشعار
    const tapped = (r) => {
      const q = r?.notification.request, path = q?.content.data?.url || q?.trigger?.remoteMessage?.data?.url;
      if (!path) return;
      const u = new URL(path, base).href;
      if (mine(u)) open(u);
    };
    const n = Notifications.addNotificationResponseReceivedListener(tapped);
    Notifications.getLastNotificationResponseAsync().then((r) => setTimeout(() => tapped(r), 500));
    const b = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canBack.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => { l.remove(); n.remove(); b.remove(); };
  }, []);

  // يقبل روابط البطاقات من موقعنا فقط
  const scanned = (u) => {
    if (!mine(u) || !/^\/(s|c)\//.test(new URL(u).pathname)) return false;
    setScan(false);
    open(u);
    return true;
  };

  if (!page) return null;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar style="auto" />
        <WebView
          ref={web} key={page.k} source={{ uri: page.u }}
          injectedJavaScriptBeforeContentLoaded={inject}
          onMessage={async (e) => {
            if (!mine(e.nativeEvent.url)) return;
            let m;
            try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
            if (m.type !== "push") return registerShop(m);
            const t = await pushToken(m.ask);
            web.current?.injectJavaScript(`window.onAppToken&&window.onAppToken(${JSON.stringify(t)},${!!m.ask});true;`);
          }}
          onNavigationStateChange={(s) => {
            canBack.current = s.canGoBack;
            const card = mine(s.url) && new URL(s.url).pathname.match(/^\/s\/[^/]+/);
            if (card) AsyncStorage.setItem("last", base + card[0]);
          }}
          onShouldStartLoadWithRequest={(r) => {
            if (mine(r.url) || r.url.startsWith("about:")) return true;
            Linking.openURL(r.url);
            return false;
          }}
          geolocationEnabled domStorageEnabled sharedCookiesEnabled setSupportMultipleWindows={false}
        />
        <Pressable onPress={() => setScan(true)} accessibilityRole="button"
          style={{ alignSelf: "stretch", alignItems: "center", paddingVertical: 14, backgroundColor: "#0F6B63" }}>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>مسح البطاقة (QR / NFC)</Text>
        </Pressable>
        {scan && <Scanner accept={scanned} onClose={() => setScan(false)} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
