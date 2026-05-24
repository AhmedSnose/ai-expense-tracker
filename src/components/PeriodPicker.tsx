import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

import { Pressable, Text, View } from "@/tw";
import {
  formatPeriodLabel,
  shiftPeriod,
  type PeriodKind,
  type PeriodRange,
} from "@/lib/period";

const KINDS: PeriodKind[] = ["day", "month", "year"];

export function PeriodPicker({
  range,
  onChange,
}: {
  range: PeriodRange;
  onChange: (next: PeriodRange) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  return (
    <View className="mx-5 mt-3 rounded-2xl border border-border bg-bg-elevated">
      <View className="flex-row p-1">
        {KINDS.map((k) => {
          const active = range.kind === k;
          return (
            <Pressable
              key={k}
              onPress={() => {
                if (k === range.kind) return;
                onChange({ ...range, kind: k });
              }}
              className={`flex-1 items-center rounded-xl py-2 ${
                active ? "bg-brand-600" : ""
              }`}
            >
              <Text
                className={
                  active
                    ? "text-sm font-medium text-white"
                    : "text-sm text-fg-muted"
                }
              >
                {t(`period.${k}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row items-center justify-between border-t border-border px-2 py-2">
        <Pressable
          onPress={() => onChange(shiftPeriod(range, -1))}
          className="h-9 w-9 items-center justify-center rounded-full active:bg-bg-muted"
        >
          <ChevronLeft size={18} color="#9ca3af" />
        </Pressable>
        <Text className="text-sm font-medium text-fg">
          {formatPeriodLabel(range, lang)}
        </Text>
        <Pressable
          onPress={() => onChange(shiftPeriod(range, 1))}
          className="h-9 w-9 items-center justify-center rounded-full active:bg-bg-muted"
        >
          <ChevronRight size={18} color="#9ca3af" />
        </Pressable>
      </View>
    </View>
  );
}
