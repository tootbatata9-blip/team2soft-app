import { useEffect, useRef, useState } from "react";
import { BackHandler, Linking } from "react-native";
import { WebView } from "react-native-webview";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { registerShop, sync } from "./geo";

const base = Constants.expoConfig.extra.baseUrl, host = new URL(base).host;
const mine = (u) => { try { return new URL(u).host === host; } catch { return false; } };
const inject = `window.Android={registerShop:function(a,b,c,d,e,f){window.ReactNativeWebView.postMessage(JSON.stringify({slug:a,name:b,lat:c,lng:d,radius:e,msg:f}))}};true;`;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export default function App() {
  const [page, setPage] = useState(null);
  const web = useRef(null), canBack = useRef(false);
  const open = (u) => setPage({ u, k: Date.now() });

  useEffect(() => {
    (async () => {
      const first = await Linking.getInitialURL(), last = await AsyncStorage.getItem("last");
      open(first && mine(first) ? first : last || base);
      sync();
    })();
    const l = Linking.addEventListener("url", ({ url }) => mine(url) && open(url));
    const n = Notifications.addNotificationResponseReceivedListener((r) => {
      const u = r.notification.request.content.data?.url;
      if (u && mine(u)) open(u);
    });
    const b = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canBack.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => { l.remove(); n.remove(); b.remove(); };
  }, []);

  if (!page) return null;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar style="auto" />
        <WebView
          ref={web} key={page.k} source={{ uri: page.u }}
          injectedJavaScriptBeforeContentLoaded={inject}
          onMessage={(e) => { try { registerShop(JSON.parse(e.nativeEvent.data)); } catch {} }}
          onNavigationStateChange={(s) => {
            canBack.current = s.canGoBack;
            if (mine(s.url) && s.url.includes("/s/")) AsyncStorage.setItem("last", s.url);
          }}
          onShouldStartLoadWithRequest={(r) => {
            if (mine(r.url) || r.url.startsWith("about:")) return true;
            Linking.openURL(r.url);
            return false;
          }}
          geolocationEnabled domStorageEnabled sharedCookiesEnabled setSupportMultipleWindows={false}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
