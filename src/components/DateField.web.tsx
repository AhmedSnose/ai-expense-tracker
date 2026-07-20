import { useTranslation } from "react-i18next";
import { Calendar } from "lucide-react-native";

import { SectionLabel } from "@/components/ui";
import { Pressable, Text, View } from "@/tw";
import { formatDate, withDateKeepingTime } from "@/lib/format";
import { useResponsive } from "@/lib/responsive";

export function DateField({
  value,
  onChange,
}: {
  value: string;
  onChange: (iso: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const r = useResponsive();
  const parsedValue = new Date(value);
  const hasValidValue = !Number.isNaN(parsedValue.getTime());

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.value) return;
    const picked = new Date(e.target.value + "T00:00:00");
    onChange(withDateKeepingTime(value, picked));
  };

  return (
    <View>
      <SectionLabel className="mb-2">{t("transaction.date")}</SectionLabel>
      <Pressable
        className="flex-row items-center justify-between border border-border bg-bg-elevated text-fg"
        style={{
          borderRadius: r.lerp(14, 18),
          paddingHorizontal: r.lerp(12, 16),
          paddingVertical: r.lerp(10, 14),
          position: "relative",
        } as any}
      >
        <Text className="text-fg" style={{ fontSize: r.text.base, flex: 1 }}>
          {hasValidValue ? formatDate(value, i18n.language) : ""}
        </Text>
        <Calendar size={r.lerp(18, 20)} color="#64748b" />
        <input
          type="date"
          value={value.slice(0, 10)}
          onChange={handleChange}
          style={{
            position: "absolute",
            top: 0,
            inset: 0,
            width: "100%",
            height: "100%",
            opacity: 0,
            cursor: "pointer",
          }}
        />
      </Pressable>
    </View>
  );
}
