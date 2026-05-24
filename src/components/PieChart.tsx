import { useMemo } from "react";
import Svg, { Circle, G, Path } from "react-native-svg";

import { View, Text } from "@/tw";

export type PieSlice = {
  key: string;
  value: number;
  color: string;
  label: string;
};

type Props = {
  data: PieSlice[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
};

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  startDeg: number,
  endDeg: number
): string {
  const large = endDeg - startDeg > 180 ? 1 : 0;
  const [sx1, sy1] = polar(cx, cy, outer, startDeg);
  const [ex1, ey1] = polar(cx, cy, outer, endDeg);
  const [sx2, sy2] = polar(cx, cy, inner, endDeg);
  const [ex2, ey2] = polar(cx, cy, inner, startDeg);
  return [
    `M ${sx1} ${sy1}`,
    `A ${outer} ${outer} 0 ${large} 1 ${ex1} ${ey1}`,
    `L ${sx2} ${sy2}`,
    `A ${inner} ${inner} 0 ${large} 0 ${ex2} ${ey2}`,
    "Z",
  ].join(" ");
}

export function PieChart({
  data,
  size = 220,
  thickness = 36,
  centerLabel,
  centerValue,
}: Props) {
  const total = useMemo(
    () => data.reduce((sum, s) => sum + (s.value > 0 ? s.value : 0), 0),
    [data]
  );

  const cx = size / 2;
  const cy = size / 2;
  const outer = size / 2 - 2;
  const inner = outer - thickness;

  if (total <= 0) {
    return (
      <View className="items-center justify-center" style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle
            cx={cx}
            cy={cy}
            r={(outer + inner) / 2}
            stroke="#e5e7eb"
            strokeWidth={thickness}
            fill="none"
          />
        </Svg>
      </View>
    );
  }

  let cursor = 0;
  const slices = data
    .filter((s) => s.value > 0)
    .map((s) => {
      const startDeg = (cursor / total) * 360;
      cursor += s.value;
      const endDeg = (cursor / total) * 360;
      // Avoid degenerate paths when there's a single slice (full circle).
      const sweep = endDeg - startDeg;
      const isFull = sweep >= 359.999;
      return { slice: s, startDeg, endDeg, isFull };
    });

  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G>
          {slices.map(({ slice, startDeg, endDeg, isFull }) => {
            if (isFull) {
              return (
                <Circle
                  key={slice.key}
                  cx={cx}
                  cy={cy}
                  r={(outer + inner) / 2}
                  stroke={slice.color}
                  strokeWidth={thickness}
                  fill="none"
                />
              );
            }
            return (
              <Path
                key={slice.key}
                d={arcPath(cx, cy, outer, inner, startDeg, endDeg)}
                fill={slice.color}
              />
            );
          })}
        </G>
      </Svg>
      {(centerLabel || centerValue) && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {centerLabel ? (
            <Text className="text-[10px] uppercase text-fg-subtle">
              {centerLabel}
            </Text>
          ) : null}
          {centerValue ? (
            <Text className="mt-1 text-lg font-semibold text-fg">
              {centerValue}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
