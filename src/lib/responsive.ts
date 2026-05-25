import { Platform, useWindowDimensions } from "react-native";

export type Responsive = ReturnType<typeof useResponsive>;

export function useResponsive() {
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const isTablet = width >= 600 && width < 1024;
  const isWide = width >= 1024;
  const scale = Math.min(1, Math.max(0, (width - 360) / 480));

  const lerp = (mobile: number, wide: number) =>
    Math.round(mobile + (wide - mobile) * scale);

  return {
    width,
    isPhone,
    isTablet,
    isWide,
    isWeb: Platform.OS === "web",
    scale,
    lerp,
    hero: {
      paddingH: lerp(14, 20),
      paddingV: lerp(12, 18),
      balanceFont: lerp(22, 32),
      subPadH: lerp(8, 12),
      subPadV: lerp(6, 10),
      subLabel: lerp(9, 11),
      subValue: lerp(11, 14),
      iconSize: lerp(12, 16),
    },
    segmented: {
      height: lerp(34, 44),
      fontSize: lerp(12, 14),
      radius: 9999,
    },
    amountInput: {
      fontSize: lerp(30, 56),
      fontSizeBig: lerp(40, 72),
      labelSize: lerp(10, 12),
    },
    button: {
      heightSm: lerp(32, 36),
      heightMd: lerp(40, 44),
      heightLg: lerp(44, 52),
      fontSizeSm: lerp(13, 14),
      fontSizeMd: lerp(14, 14),
      fontSizeLg: lerp(15, 16),
      padX: lerp(14, 18),
    },
    card: {
      radius: lerp(16, 24),
      padding: lerp(12, 16),
    },
    text: {
      xs: lerp(11, 12),
      sm: lerp(12, 14),
      base: lerp(13, 15),
      lg: lerp(15, 18),
      xl: lerp(17, 20),
    },
    tabBar: {
      height: lerp(54, 64),
      fabSize: lerp(48, 56),
      fabOffset: lerp(18, 22),
      iconSize: lerp(18, 22),
      labelSize: lerp(9, 11),
    },
    sectionGap: lerp(12, 20),
    gutter: lerp(16, 20),
  };
}
