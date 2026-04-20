import React from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeTop } from "@/lib/useSafeTop";
import {
  Wallet,
  Star,
  Settings,
  ChevronRight,
  Handshake,
  BadgeCheck,
  LogOut,
  TrendingUp,
  ShieldCheck,
} from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth/auth-client";

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 14,
        alignItems: "center",
        borderWidth: 1,
        borderColor: COLORS.line,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: `${accent}18`,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 6,
        }}
      >
        {icon}
      </View>
      <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.ink }}>
        {value}
      </Text>
      <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2, textAlign: "center" }}>
        {label}
      </Text>
    </View>
  );
}

function MenuItem({
  icon,
  label,
  sub,
  onPress,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="active:opacity-70"
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.line,
        gap: 12,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: danger ? "#FFEBEE" : COLORS.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontWeight: "700",
            color: danger ? COLORS.danger : COLORS.ink,
            fontSize: 15,
          }}
        >
          {label}
        </Text>
        {sub ? (
          <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 1 }}>
            {sub}
          </Text>
        ) : null}
      </View>
      <ChevronRight color={danger ? COLORS.danger : COLORS.muted} size={18} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const topPadding = useSafeTop();
  const user = useClutterStore((s) => s.user);
  const listings = useClutterStore((s) => s.listings);
  const resetDemo = useClutterStore((s) => s.resetDemo);

  const { data: session } = authClient.useSession();
  const userId = session?.user?.id ?? "";

  const { data: ratingsData } = useQuery({
    queryKey: ["user-ratings", userId],
    queryFn: async () => {
      if (!userId) return null;
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      const r = await fetch(`${baseUrl}/api/ratings/user/${userId}`);
      return r.json() as Promise<{ data: { user: { rating: number; completedDeals: number }; ratings: Array<{ id: string; score: number; comment: string | null; createdAt: string; from: { name: string }; listing: { title: string } }> } }>;
    },
    enabled: !!userId,
    staleTime: 30000,
  });

  const soldCount = listings.filter(
    (l) => l.sellerId === user.id && l.status === "completed"
  ).length;

  const handleReset = () => {
    Alert.alert(
      "Reset demo",
      "This will wipe all data and restart the onboarding. Use for testing.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: () => {
            resetDemo();
            router.replace("/onboarding" as any);
          },
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} testID="profile-screen">
        {/* Header */}
        <LinearGradient
          colors={[COLORS.teal, COLORS.tealDark]}
          style={{ paddingBottom: 60, paddingTop: topPadding }}
        >
            <View className="px-5 pt-2 pb-0 flex-row justify-between items-center">
              <View>
                <Text
                  style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 }}
                >
                  MY PROFILE
                </Text>
                <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", marginTop: 2 }}>
                  {user.name}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push("/settings" as any)}
                testID="settings-button"
                style={{
                  backgroundColor: "rgba(255,255,255,0.18)",
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Settings color="#fff" size={20} />
              </Pressable>
            </View>
        </LinearGradient>

        {/* Avatar + rating */}
        <View
          style={{
            marginTop: -44,
            marginHorizontal: 20,
            backgroundColor: "#fff",
            borderRadius: 20,
            padding: 20,
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.08,
            shadowRadius: 12,
            elevation: 4,
            marginBottom: 16,
          }}
        >
          <View
            style={{
              width: 70,
              height: 70,
              borderRadius: 35,
              backgroundColor: COLORS.tealLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 30, fontWeight: "800", color: COLORS.tealDark }}>
              {user.name.charAt(0)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.ink }}>
              {user.name}
            </Text>
            <Text style={{ color: COLORS.muted, fontSize: 13, marginTop: 2 }}>
              📍 {user.zipcode} · Member since {new Date(user.joinedAt).getFullYear()}
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                marginTop: 6,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: "#FFF8E1",
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 999,
                }}
              >
                <Star color={COLORS.orange} size={13} fill={COLORS.orange} />
                <Text style={{ fontWeight: "800", color: COLORS.orange, fontSize: 13 }}>
                  {user.rating.toFixed(1)}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: COLORS.tealLight,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 999,
                }}
              >
                <BadgeCheck color={COLORS.tealDark} size={13} />
                <Text style={{ fontWeight: "700", color: COLORS.tealDark, fontSize: 12 }}>
                  Verified
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Wallet card */}
        <View style={{ marginHorizontal: 20, marginBottom: 16 }}>
          <LinearGradient
            colors={[COLORS.ink, "#1A3830"]}
            style={{
              borderRadius: 20,
              padding: 20,
            }}
          >
            <View
              style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}
            >
              <View>
                <Text
                  style={{ color: "rgba(255,255,255,0.65)", fontSize: 12, fontWeight: "700", letterSpacing: 1 }}
                >
                  WALLET BALANCE
                </Text>
                <Text
                  style={{ color: "#fff", fontSize: 36, fontWeight: "800", marginTop: 4 }}
                >
                  {formatMoney(user.balance)}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.12)",
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Wallet color="#fff" size={24} />
              </View>
            </View>
            {user.pendingBalance > 0 ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginTop: 14,
                  backgroundColor: "rgba(255,255,255,0.1)",
                  borderRadius: 10,
                  padding: 10,
                }}
              >
                <TrendingUp color="rgba(255,255,255,0.8)" size={14} />
                <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 13 }}>
                  {formatMoney(user.pendingBalance)} pending from active auctions
                </Text>
              </View>
            ) : null}
          </LinearGradient>
        </View>

        {/* Stats row */}
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            marginHorizontal: 20,
            marginBottom: 20,
          }}
        >
          <StatCard
            icon={<Handshake color={COLORS.teal} size={20} />}
            label="Completed deals"
            value={String(ratingsData?.data?.user?.completedDeals ?? user.completedDeals)}
            accent={COLORS.teal}
          />
          <StatCard
            icon={<Star color={COLORS.orange} size={20} />}
            label="Rating"
            value={`${(ratingsData?.data?.user?.rating ?? user.rating).toFixed(1)} ★`}
            accent={COLORS.orange}
          />
          <StatCard
            icon={<TrendingUp color={COLORS.green} size={20} />}
            label="Items sold"
            value={String(soldCount)}
            accent={COLORS.green}
          />
        </View>

        {/* Recent reviews */}
        {(ratingsData?.data?.ratings?.length ?? 0) > 0 ? (
          <View style={{ marginHorizontal: 20, marginBottom: 20 }}>
            <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 16, marginBottom: 12 }}>
              Recent Reviews
            </Text>
            {ratingsData!.data.ratings.slice(0, 5).map((r) => (
              <View key={r.id} style={{
                backgroundColor: "#fff", borderRadius: 14, padding: 14,
                borderWidth: 1, borderColor: COLORS.line, marginBottom: 8,
              }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 14 }}>{r.from.name}</Text>
                  <View style={{ flexDirection: "row", gap: 2 }}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={12} color={s <= r.score ? COLORS.orange : "#D1D5DB"} fill={s <= r.score ? COLORS.orange : "transparent"} />
                    ))}
                  </View>
                </View>
                {r.comment ? (
                  <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 18 }}>{r.comment}</Text>
                ) : null}
                <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>
                  {r.listing.title} · {new Date(r.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Menu */}
        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 16,
            marginHorizontal: 20,
            marginBottom: 20,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: COLORS.line,
          }}
        >
          <MenuItem
            icon={<Settings color={COLORS.inkSoft} size={18} />}
            label="Settings"
            sub="Radius, notifications, terms"
            onPress={() => router.push("/settings" as any)}
          />
          <MenuItem
            icon={<Text style={{ fontSize: 18 }}>📋</Text>}
            label="Terms of Service"
            sub="We're just the platform"
            onPress={() => {}}
          />
          <MenuItem
            icon={<Text style={{ fontSize: 18 }}>🔒</Text>}
            label="Privacy Policy"
            onPress={() => {}}
          />
          <MenuItem
            icon={<LogOut color={COLORS.danger} size={18} />}
            label="Reset Demo"
            sub="Wipes data — for testing"
            onPress={handleReset}
            danger
          />
        </View>

        {/* Admin Access */}
        <Pressable
          onPress={() => router.push("/admin-login" as any)}
          testID="admin-access-button"
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            marginTop: 8,
            marginBottom: 8,
            paddingVertical: 10,
          }}
        >
          <ShieldCheck size={14} color="#7C8A86" />
          <Text style={{ color: "#7C8A86", fontSize: 13 }}>Admin Access</Text>
        </Pressable>

        <Text
          style={{
            textAlign: "center",
            color: COLORS.muted,
            fontSize: 12,
            paddingBottom: 40,
          }}
        >
          clutter.sale · v1.0 · Better than Goodwill™
        </Text>
      </ScrollView>
    </View>
  );
}
