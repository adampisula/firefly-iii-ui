import { useColorScheme } from "react-native";
import { useSettings } from "./lib/settings";

const dark = {
  bg: "#0b110e",
  card: "#151d19",
  raised: "#1e2923",
  line: "#2a3731",
  ink: "#f3f7f5",
  muted: "#a3b5ac",
  accent: "#6ee0a1",
  on: "#07140d",
  warn: "#f0c062",
  bad: "#ff9b85",
  wash: "#17372a",
};
export type Colors = typeof dark;
const light: Colors = {
  bg: "#f3f6f4",
  card: "#ffffff",
  raised: "#e9efec",
  line: "#dbe3df",
  ink: "#0a0f0d",
  muted: "#53635b",
  accent: "#137a50",
  on: "#ffffff",
  warn: "#855600",
  bad: "#b3402b",
  wash: "#d8efe3",
};

export function useDark(): boolean {
  const system = useColorScheme();
  const { appearance } = useSettings();
  return appearance === "system" ? system !== "light" : appearance === "dark";
}

export function useColors(): Colors {
  return useDark() ? dark : light;
}

export const FONT = {
  400: "Urbanist_400Regular",
  500: "Urbanist_500Medium",
  600: "Urbanist_600SemiBold",
  700: "Urbanist_700Bold",
} as const;
export type Weight = keyof typeof FONT;
