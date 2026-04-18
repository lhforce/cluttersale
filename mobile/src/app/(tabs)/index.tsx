import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Search, SlidersHorizontal, Sparkles, MapPin } from "lucide-react-native";
import { useRouter, Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";
import { ListingCard } from "@/components/ListingCard";
import type { Category } from "@/lib/types";

const CATEGORIES: { key: "all" | Category; label: string; emoji: string }[] = [
  { key: "all", label: "All", emoji: "✨" },
  { key: "furniture", label: "Furniture", emoji: "🛋️" },
  { key: "electronics", label: "Electronics", emoji: "📺" },
  { key: "clothes", label: "Clothes", emoji: "👕" },
  { key: "tools", label: "Tools", emoji: "🔧" },
  { key: "kitchen", label: "Kitchen", emoji: "🍳" },
  { key: "sports", label: "Sports", emoji: "🚴" },
  { key: "toys", label: "Toys", emoji: "🧸" },
  { key: "books", label: "Books", emoji: "📚" },
  { key: "other", label: "Other", emoji: "📦" },
];

export default function BrowseScreen() {
  const router = useRouter();
  const hasHydrated = useClutterStore((s) => s._hasHydrated);
  const onboardedAt = useClutterStore((s) => s.onboardedAt);
  const profileSetupComplete = useClutterStore((s) => s.profileSetupComplete);
  const listings = useClutterStore((s) => s.listings);
  const searchRadius = useClutterStore((s) => s.searchRadius);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<"all" | Category>("all");

  // Wait for Zustand to hydrate from AsyncStorage before deciding where to go
  if (!hasHydrated) {
    return (
      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg }}
        testID="loading-screen"
      >
        <ActivityIndicator size="large" color={COLORS.teal} />
      </View>
    );
  }

  // After hydration: redirect new users to onboarding or profile setup
  if (!onboardedAt) {
    return <Redirect href="/onboarding" />;
  }
  if (!profileSetupComplete) {
    return <Redirect href="/profile-setup" />;
  }

  const filtered = listings.filter((l) => {
    if (l.status !== "live") return false;
    if (l.distanceMiles > searchRadius) return false;
    if (cat !== "all" && l.category !== cat) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      if (
        !l.title.toLowerCase().includes(q) &&
        !l.description.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <LinearGradient
        colors={[COLORS.teal, COLORS.tealDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ paddingBottom: 16 }}
      >
        <SafeAreaView edges={["top"]}>
          <View className="px-5 pt-2 pb-4">
            <View className="flex-row items-center justify-between mb-3">
              <View>
                <Text
                  style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 }}
                >
                  CLUTTER.SALE
                </Text>
                <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", marginTop: 2 }}>
                  Snap from the couch
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.18)",
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <MapPin color="#fff" size={14} />
                <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
                  {searchRadius}mi
                </Text>
              </View>
            </View>

            <View
              style={{
                backgroundColor: "#fff",
                borderRadius: 16,
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 14,
                height: 48,
                gap: 10,
              }}
            >
              <Search color={COLORS.muted} size={20} />
              <TextInput
                testID="browse-search"
                placeholder="Search local clutter…"
                placeholderTextColor={COLORS.muted}
                value={query}
                onChangeText={setQuery}
                style={{ flex: 1, fontSize: 15, color: COLORS.ink }}
              />
              <Pressable
                onPress={() => router.push("/settings" as any)}
                hitSlop={12}
                testID="open-filters"
              >
                <SlidersHorizontal color={COLORS.teal} size={20} />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 14, gap: 8 }}
        >
          {CATEGORIES.map((c) => {
            const active = cat === c.key;
            return (
              <Pressable
                key={c.key}
                testID={`cat-${c.key}`}
                onPress={() => setCat(c.key)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 999,
                  backgroundColor: active ? COLORS.ink : "#fff",
                  borderWidth: 1,
                  borderColor: active ? COLORS.ink : COLORS.line,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Text style={{ fontSize: 14 }}>{c.emoji}</Text>
                <Text
                  style={{
                    color: active ? "#fff" : COLORS.inkSoft,
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        testID="browse-list"
        data={filtered}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <ListingCard listing={item} />}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 40 }}
        ListHeaderComponent={
          <View className="flex-row items-center justify-between px-1 pb-3">
            <Text style={{ fontSize: 18, fontWeight: "800", color: COLORS.ink }}>
              Fresh finds nearby
            </Text>
            <View className="flex-row items-center" style={{ gap: 4 }}>
              <Sparkles color={COLORS.orange} size={14} />
              <Text style={{ color: COLORS.orange, fontSize: 12, fontWeight: "700" }}>
                {filtered.length} live
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View className="items-center justify-center py-16 px-6">
            <Text style={{ fontSize: 40, marginBottom: 10 }}>🧺</Text>
            <Text style={{ fontSize: 17, fontWeight: "700", color: COLORS.ink }}>
              No clutter in this range
            </Text>
            <Text style={{ color: COLORS.muted, textAlign: "center", marginTop: 6 }}>
              Try a different category or widen your radius in settings.
            </Text>
          </View>
        }
      />
    </View>
  );
}
