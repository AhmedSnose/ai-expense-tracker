import { View } from "@/tw";
import { VOICE_LEVEL_BARS } from "@/hooks/useVoiceCapture";

export function VoiceMeter({
  levels,
  active,
}: {
  levels: number[];
  active: boolean;
}) {
  return (
    <View
      className="flex-row items-center gap-1"
      style={{ height: 36 }}
    >
      {Array.from({ length: VOICE_LEVEL_BARS }).map((_, i) => {
        const v = levels[i] ?? 0;
        const height = Math.max(4, Math.round(v * 32) + (active ? 4 : 0));
        return (
          <View
            key={i}
            className={active ? "bg-brand-500" : "bg-border"}
            style={{ width: 3, height, borderRadius: 2 }}
          />
        );
      })}
    </View>
  );
}
