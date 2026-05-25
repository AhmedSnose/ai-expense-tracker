import type { ReactNode } from "react";
import { ActivityIndicator } from "react-native";

import { Pressable, Text, View } from "@/tw";
import { useResponsive } from "@/lib/responsive";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_BASE =
  "flex-row items-center justify-center gap-2 rounded-xl disabled:opacity-40";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-brand-600 active:bg-brand-700",
  secondary: "bg-bg-elevated border border-border active:bg-bg-muted",
  ghost: "active:bg-bg-muted",
  danger: "bg-bg-elevated border border-danger active:bg-bg-muted",
};

const BUTTON_TEXT: Record<ButtonVariant, string> = {
  primary: "text-white",
  secondary: "text-fg",
  ghost: "text-fg",
  danger: "text-danger",
};

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  loading,
  disabled,
  fullWidth = true,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
}) {
  const r = useResponsive();
  const height =
    size === "sm"
      ? r.button.heightSm
      : size === "lg"
        ? r.button.heightLg
        : r.button.heightMd;
  const fontSize =
    size === "sm"
      ? r.button.fontSizeSm
      : size === "lg"
        ? r.button.fontSizeLg
        : r.button.fontSizeMd;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={`${BUTTON_BASE} ${BUTTON_VARIANT[variant]} ${
        fullWidth ? "w-full" : ""
      }`}
      style={{
        height,
        paddingHorizontal: r.button.padX,
      }}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? "#fff" : "#94a3b8"} />
      ) : (
        <>
          {icon}
          <Text
            className={`${BUTTON_TEXT[variant]} font-semibold`}
            style={{ fontSize }}
          >
            {label}
          </Text>
          {iconRight}
        </>
      )}
    </Pressable>
  );
}

export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  const r = useResponsive();
  return (
    <View
      className={`border border-border bg-bg-elevated ${className}`}
      style={{
        borderRadius: r.card.radius,
        padding: padded ? r.card.padding : 0,
      }}
    >
      {children}
    </View>
  );
}

export function SectionLabel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Text
      className={`font-semibold uppercase tracking-wider text-fg-subtle ${className}`}
      style={{ fontSize: 11 }}
    >
      {children}
    </Text>
  );
}

export function IconBadge({
  color = "#64748b",
  size = 40,
  children,
}: {
  color?: string;
  size?: number;
  children: ReactNode;
}) {
  return (
    <View
      className="items-center justify-center"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        borderRadius: Math.round(size * 0.32),
      }}
    >
      {children}
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  const r = useResponsive();
  return (
    <View
      className="flex-row items-end justify-between"
      style={{
        paddingHorizontal: r.gutter,
        paddingTop: r.lerp(10, 14),
        paddingBottom: r.lerp(6, 10),
      }}
    >
      <View className="flex-1">
        {subtitle ? (
          <Text
            className="font-semibold uppercase tracking-wider text-fg-subtle"
            style={{ fontSize: 10 }}
          >
            {subtitle}
          </Text>
        ) : null}
        <Text
          className="font-bold text-fg"
          style={{ fontSize: r.lerp(20, 24) }}
        >
          {title}
        </Text>
      </View>
      {right ? <View>{right}</View> : null}
    </View>
  );
}
