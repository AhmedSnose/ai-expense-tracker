import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

import { Pressable, Text, View } from "@/tw";
import {
  formatPeriodLabel,
  shiftPeriod,
  type PeriodKind,
  type PeriodRange,
} from "@/lib/period";
import { useResponsive } from "@/lib/responsive";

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
  const r = useResponsive();
  const isRTL = i18n.dir() === "rtl";
  const PrevIcon = isRTL ? ChevronRight : ChevronLeft;
  const NextIcon = isRTL ? ChevronLeft : ChevronRight;
  const navBtn = r.lerp(26, 32);

  return (
    <View
      style={{
        marginHorizontal: r.gutter,
        marginTop: r.lerp(6, 10),
        gap: r.lerp(6, 8),
      }}
    >
      <View
        className="flex-row bg-bg-muted"
        style={{
          height: r.segmented.height,
          borderRadius: r.segmented.radius,
          padding: 3,
        }}
      >
        {KINDS.map((k) => {
          const active = range.kind === k;
          return (
            <Pressable
              key={k}
              onPress={() => {
                if (k === range.kind) return;
                onChange({ ...range, kind: k });
              }}
              className={`flex-1 items-center justify-center ${
                active ? "bg-brand-600" : ""
              }`}
              style={{ borderRadius: r.segmented.radius }}
            >
              <Text
                className={
                  active
                    ? "font-semibold text-white"
                    : "font-medium text-fg-muted"
                }
                style={{ fontSize: r.segmented.fontSize }}
              >
                {t(`period.${k}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => onChange(shiftPeriod(range, -1))}
          className="items-center justify-center rounded-full bg-bg-muted active:bg-border"
          style={{ width: navBtn, height: navBtn }}
        >
          <PrevIcon size={r.lerp(14, 18)} color="#64748b" />
        </Pressable>
        <Text
          className="font-semibold text-fg"
          style={{ fontSize: r.text.sm }}
        >
          {formatPeriodLabel(range, lang)}
        </Text>
        <Pressable
          onPress={() => onChange(shiftPeriod(range, 1))}
          className="items-center justify-center rounded-full bg-bg-muted active:bg-border"
          style={{ width: navBtn, height: navBtn }}
        >
          <NextIcon size={r.lerp(14, 18)} color="#64748b" />
        </Pressable>
      </View>
    </View>
  );
}
