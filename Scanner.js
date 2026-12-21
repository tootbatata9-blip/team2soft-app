import { useEffect, useRef } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import NfcManager, { Ndef, NfcEvents } from "react-native-nfc-manager";

// يقرأ QR بالكاميرا وملصق NFC في نفس الوقت
export default function Scanner({ accept, onClose }) {
  const [perm, ask] = useCameraPermissions();
  const done = useRef(false);
  const read = (u) => { if (!done.current && accept(u)) done.current = true; };

  useEffect(() => { ask(); }, []);
  useEffect(() => {
    let on = true;
    (async () => {
      try {
        if (!(await NfcManager.isSupported()) || !on) return;
        await NfcManager.start();
        NfcManager.setEventListener(NfcEvents.DiscoverTag, (tag) => {
          for (const r of tag?.ndefMessage || []) {
            try { read(Ndef.uri.decodePayload(Uint8Array.from(r.payload))); } catch {}
          }
        });
        await NfcManager.registerTagEvent();
      } catch {}
    })();
    return () => {
      on = false;
      try {
        NfcManager.setEventListener(NfcEvents.DiscoverTag, null);
        NfcManager.unregisterTagEvent().catch(() => {});
      } catch {}
    };
  }, []);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        {perm?.granted
          ? <CameraView style={StyleSheet.absoluteFill} barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => read(data)} />
          : <Pressable style={s.btn} onPress={ask}><Text style={s.dark}>السماح بالكاميرا</Text></Pressable>}
        <Text style={s.hint}>وجّه الكاميرا على رمز QR أو قرّب الهاتف من ملصق NFC</Text>
        <Pressable style={[s.btn, s.close]} onPress={onClose}><Text style={s.dark}>إغلاق</Text></Pressable>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
  hint: { position: "absolute", top: 60, marginHorizontal: 24, color: "#fff", backgroundColor: "rgba(0,0,0,.6)", padding: 12, borderRadius: 12, textAlign: "center" },
  btn: { backgroundColor: "#fff", paddingVertical: 14, paddingHorizontal: 32, borderRadius: 99 },
  close: { position: "absolute", bottom: 50 },
  dark: { color: "#0b1f1a", fontWeight: "700" },
});
