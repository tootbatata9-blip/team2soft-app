// يجعل لمس ملصق المتجر يفتح التطبيق على البطاقة مباشرة
const { withAndroidManifest } = require("expo/config-plugins");

module.exports = (config, { host }) => withAndroidManifest(config, (c) => {
  const main = c.modResults.manifest.application[0].activity.find((a) => a.$["android:name"] === ".MainActivity");
  (main["intent-filter"] ||= []).push({
    action: [{ $: { "android:name": "android.nfc.action.NDEF_DISCOVERED" } }],
    category: [{ $: { "android:name": "android.intent.category.DEFAULT" } }],
    data: [{ $: { "android:scheme": "https", "android:host": host, "android:pathPrefix": "/s/" } }],
  });
  return c;
});
