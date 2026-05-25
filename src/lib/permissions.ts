import { Platform } from "react-native";

export type MicResult = {
  granted: boolean;
  canAskAgain: boolean;
};

export async function ensureMicPermission(): Promise<MicResult> {
  if (Platform.OS === "web") {
    return { granted: true, canAskAgain: true };
  }
  const mod = await import("expo-audio");
  const current = await mod.getRecordingPermissionsAsync();
  if (current.granted) {
    return { granted: true, canAskAgain: current.canAskAgain };
  }
  const next = await mod.requestRecordingPermissionsAsync();
  return { granted: next.granted, canAskAgain: next.canAskAgain };
}
