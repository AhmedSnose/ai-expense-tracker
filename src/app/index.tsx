import { Redirect } from "expo-router";

export default function Gate() {
  return <Redirect href="/(tabs)" />;
}
