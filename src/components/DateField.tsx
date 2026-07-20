import { useState } from "react";
import { Platform } from "react-native";
import { useTranslation } from "react-i18next";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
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
  const [isOpen, setIsOpen] = useState(false);
  const parsedValue = new Date(value);
  const hasValidValue = !Number.isNaN(parsedValue.getTime());
  const pickerValue = hasValidValue ? parsedValue : new Date();

  const handleDateChange = (
    _event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === "android") {
      setIsOpen(false);
    }
    if (selectedDate) {
      onChange(withDateKeepingTime(value, selectedDate));
    }
  };

  return (
    <View>
      <SectionLabel className="mb-2">{t("transaction.date")}</SectionLabel>
      <Pressable
        onPress={() => setIsOpen((open) => !open)}
        className="flex-row items-center justify-between border border-border bg-bg-elevated text-fg"
        style={{
          borderRadius: r.lerp(14, 18),
          paddingHorizontal: r.lerp(12, 16),
          paddingVertical: r.lerp(10, 14),
        }}
      >
        <Text className="text-fg" style={{ fontSize: r.text.base }}>
          {hasValidValue ? formatDate(value, i18n.language) : ""}
        </Text>
        <Calendar size={r.lerp(18, 20)} color="#64748b" />
      </Pressable>

      {isOpen && (
        <DateTimePicker
          value={pickerValue}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleDateChange}
        />
      )}
    </View>
  );
}
