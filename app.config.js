const base = (process.env.BASE_URL || "https://example.com").replace(/\/$/, "");
const host = new URL(base).host;
module.exports = {
  expo: {
    name: "team2soft",
    slug: "team2soft",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    scheme: "team2soft",
    userInterfaceStyle: "automatic",
    ios: { bundleIdentifier: "com.team2soft.loyalty", supportsTablet: false },
    android: {
      package: "com.team2soft.loyalty",
      googleServicesFile: "./google-services.json",
      adaptiveIcon: { foregroundImage: "./assets/foreground.png", backgroundColor: "#0F6B63" },
      intentFilters: [{
        action: "VIEW", autoVerify: false, category: ["BROWSABLE", "DEFAULT"],
        data: [{ scheme: "https", host, pathPrefix: "/s/" }, { scheme: "https", host, pathPrefix: "/c/" }],
      }],
    },
    plugins: [
      ["expo-camera", { cameraPermission: "نستخدم الكاميرا لمسح رمز البطاقة.", recordAudioAndroid: false }],
      ["react-native-nfc-manager", { nfcPermission: "نستخدم NFC لفتح بطاقتك." }],
      ["./nfc-link", { host }],
      ["expo-location", {
        isAndroidBackgroundLocationEnabled: true,
        isIosBackgroundLocationEnabled: true,
        locationAlwaysAndWhenInUsePermission: "نستخدم موقعك لتنبيهك عند اقترابك من المتجر. يبقى الموقع على جهازك ولا يُرسل إلى أي خادم.",
        locationWhenInUsePermission: "نستخدم موقعك لتنبيهك عند اقترابك من المتجر.",
      }],
      ["expo-notifications", { icon: "./assets/notification.png", color: "#0F6B63" }],
    ],
    extra: { baseUrl: base },
  },
};
