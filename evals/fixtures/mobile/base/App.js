import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { useEffect, useState } from "react";
import { Button, SafeAreaView, Text } from "react-native";
import { createCheckins } from "./src/checkins.js";

const send = async (checkin) => {
  const res = await fetch("https://rounds.example/checkins", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(checkin),
  });
  if (!res.ok) throw new Error(`server answered ${res.status}`);
};
const checkins = createCheckins({ storage: AsyncStorage, send });

export default function App() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    checkins.sync();
    return NetInfo.addEventListener((state) => state.isConnected && checkins.sync());
  }, []);
  const press = async () => {
    try {
      await checkins.add({ door: "Main door", at: new Date().toISOString() });
      setMessage("Checked in");
    } catch {
      setMessage("Could not check in");
    }
  };
  return (
    <SafeAreaView>
      <Button title="Check in at the main door" onPress={press} />
      <Text accessibilityLiveRegion="polite">{message}</Text>
    </SafeAreaView>
  );
}
