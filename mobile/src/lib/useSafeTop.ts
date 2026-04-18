import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Returns a reliable top inset. Falls back to 44pt on iOS if the safe-area
// context reports 0 (happens when initialWindowMetrics is null in some envs).
export function useSafeTop(): number {
  const insets = useSafeAreaInsets();
  if (Platform.OS !== "ios") return insets.top;
  return insets.top > 0 ? insets.top : 44;
}
