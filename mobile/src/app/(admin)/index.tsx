import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Modal,
} from "react-native";
import { useQuery, useQueryClient, useQueries } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import {
  Users,
  Package,
  DollarSign,
  AlertTriangle,
  Tag,
  TrendingUp,
  LogOut,
  ChevronRight,
  ShoppingBag,
  ShieldCheck,
  X,
} from "lucide-react-native";
import { adminApi } from "@/lib/api/admin-api";
import { adminAuthClient } from "@/lib/auth/admin-auth-client";
import { useAdminSession, useInvalidateAdminSession } from "@/lib/auth/use-admin-session";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Period = "all" | "day" | "week" | "month" | "year";

const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "All Time" },
  { key: "day", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "year", label: "This Year" },
];

interface KPIs {
  totalUsers: number;
  activeUsers: number;
  totalListings: number;
  activeListings: number;
  totalDisputes: number;
  openDisputes: number;
  activeCoupons: number;
  totalBids: number;
  totalSales: number;
  totalRevenue: number;
  recentUsers: Array<{
    id: string;
    name: string;
    email: string;
    createdAt: string;
    status: string;
  }>;
}

type KPICardDef = {
  id: string;
  label: string;
  icon: any;
  iconColor: string;
  bgColor: string;
  getValue: (kpis: KPIs) => string | number;
  getSubValue?: (kpis: KPIs) => string;
  getDetailRows: (kpis: KPIs) => Array<{ label: string; value: string | number; color?: string }>;
};

const CARD_DEFS: KPICardDef[] = [
  {
    id: "members",
    label: "Total Members",
    icon: Users,
    iconColor: "#00BFA5",
    bgColor: "rgba(0,191,165,0.15)",
    getValue: (k) => k.totalUsers,
    getSubValue: (k) => `${k.activeUsers} active`,
    getDetailRows: (k) => [
      { label: "Total Members", value: k.totalUsers, color: "#00BFA5" },
      { label: "Active", value: k.activeUsers, color: "#34D399" },
      { label: "Inactive", value: Math.max(0, k.totalUsers - k.activeUsers), color: "#6B7280" },
    ],
  },
  {
    id: "revenue",
    label: "Platform Revenue",
    icon: DollarSign,
    iconColor: "#F6D860",
    bgColor: "rgba(246,216,96,0.15)",
    getValue: (k) => `$${k.totalRevenue.toFixed(2)}`,
    getSubValue: () => "10% platform fee",
    getDetailRows: (k) => [
      { label: "Platform Revenue", value: `$${k.totalRevenue.toFixed(2)}`, color: "#F6D860" },
      { label: "Gross Bid Volume", value: `$${(k.totalRevenue * 10).toFixed(2)}`, color: "#60A5FA" },
      { label: "Fee Rate", value: "10%", color: "#6B7280" },
    ],
  },
  {
    id: "listings",
    label: "Total Listings",
    icon: Package,
    iconColor: "#60A5FA",
    bgColor: "rgba(96,165,250,0.15)",
    getValue: (k) => k.totalListings,
    getSubValue: (k) => `${k.activeListings} live`,
    getDetailRows: (k) => [
      { label: "Total Listings", value: k.totalListings, color: "#60A5FA" },
      { label: "Live / Active", value: k.activeListings, color: "#34D399" },
      { label: "Sold", value: k.totalSales, color: "#F472B6" },
      { label: "Other", value: Math.max(0, k.totalListings - k.activeListings - k.totalSales), color: "#6B7280" },
    ],
  },
  {
    id: "disputes",
    label: "Open Disputes",
    icon: AlertTriangle,
    iconColor: "#FB923C",
    bgColor: "rgba(251,146,60,0.15)",
    getValue: (k) => k.openDisputes,
    getSubValue: (k) => `${k.totalDisputes} total`,
    getDetailRows: (k) => [
      { label: "Open / Investigating", value: k.openDisputes, color: "#FB923C" },
      { label: "Total Disputes", value: k.totalDisputes, color: "#6B7280" },
      { label: "Resolved", value: Math.max(0, k.totalDisputes - k.openDisputes), color: "#34D399" },
    ],
  },
  {
    id: "coupons",
    label: "Active Coupons",
    icon: Tag,
    iconColor: "#A78BFA",
    bgColor: "rgba(167,139,250,0.15)",
    getValue: (k) => k.activeCoupons,
    getDetailRows: (k) => [
      { label: "Active Coupons", value: k.activeCoupons, color: "#A78BFA" },
    ],
  },
  {
    id: "bids",
    label: "Total Bids",
    icon: TrendingUp,
    iconColor: "#34D399",
    bgColor: "rgba(52,211,153,0.15)",
    getValue: (k) => k.totalBids,
    getDetailRows: (k) => [
      { label: "Total Bids", value: k.totalBids, color: "#34D399" },
    ],
  },
  {
    id: "sales",
    label: "Total Sales",
    icon: ShoppingBag,
    iconColor: "#F472B6",
    bgColor: "rgba(244,114,182,0.15)",
    getValue: (k) => k.totalSales,
    getSubValue: () => "completed listings",
    getDetailRows: (k) => [
      { label: "Completed Sales", value: k.totalSales, color: "#F472B6" },
    ],
  },
];

function StatCard({
  label,
  value,
  subValue,
  icon: Icon,
  iconColor,
  bgColor,
  onExpand,
}: {
  label: string;
  value: string | number;
  subValue?: string;
  icon: any;
  iconColor: string;
  bgColor: string;
  onExpand: () => void;
}) {
  return (
    <Pressable
      onPress={onExpand}
      style={({ pressed }) => ({
        flex: 1,
        backgroundColor: pressed ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.05)",
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
      })}
      testID={`stat-card-${label.toLowerCase().replace(/\s/g, "-")}`}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: bgColor,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 12,
        }}
      >
        <Icon color={iconColor} size={18} />
      </View>
      <Text style={{ fontSize: 24, fontWeight: "800", color: "#fff" }}>{value}</Text>
      <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 2, fontWeight: "500" }}>{label}</Text>
      {subValue ? (
        <Text style={{ fontSize: 11, color: iconColor, marginTop: 4 }}>{subValue}</Text>
      ) : null}
      <Text style={{ fontSize: 9, color: "#374151", marginTop: 6, fontWeight: "600", letterSpacing: 0.5 }}>
        TAP FOR DETAILS  ▸
      </Text>
    </Pressable>
  );
}

function KPIDetailScreen({ cardDef, onClose }: { cardDef: KPICardDef; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [activePeriod, setActivePeriod] = useState<Period>("all");

  const { data: kpis, isLoading } = useQuery({
    queryKey: ["admin-kpis", activePeriod],
    queryFn: () => adminApi.get<KPIs>(`/api/admin/kpis?period=${activePeriod}`),
    staleTime: 30000,
  });

  const allPeriodResults = useQueries({
    queries: PERIODS.map((p) => ({
      queryKey: ["admin-kpis", p.key],
      queryFn: () => adminApi.get<KPIs>(`/api/admin/kpis?period=${p.key}`),
      staleTime: 30000,
    })),
  });

  const Icon = cardDef.icon;
  const value = kpis ? cardDef.getValue(kpis) : "—";
  const subValue = kpis && cardDef.getSubValue ? cardDef.getSubValue(kpis) : null;
  const details = kpis ? cardDef.getDetailRows(kpis) : [];

  return (
    <Modal animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <LinearGradient colors={["#0D1117", "#0D1F2D"]} style={{ flex: 1 }}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }} testID="kpi-detail-screen">
          {/* Header row */}
          <View
            style={{
              paddingTop: insets.top + 16,
              paddingHorizontal: 20,
              paddingBottom: 20,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: cardDef.bgColor,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon color={cardDef.iconColor} size={22} />
              </View>
              <Text style={{ fontSize: 20, fontWeight: "800", color: "#fff", letterSpacing: -0.5 }}>
                {cardDef.label}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              testID="kpi-detail-close"
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: "rgba(255,255,255,0.1)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X color="#fff" size={18} />
            </Pressable>
          </View>

          {/* Period tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingRight: 16 }}
            style={{ marginBottom: 32, flexGrow: 0 }}
          >
            {PERIODS.map((p) => (
              <Pressable
                key={p.key}
                onPress={() => setActivePeriod(p.key)}
                testID={`period-${p.key}`}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: activePeriod === p.key ? cardDef.iconColor : "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderColor: activePeriod === p.key ? cardDef.iconColor : "rgba(255,255,255,0.1)",
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: activePeriod === p.key ? "#0D1117" : "#6B7280",
                  }}
                >
                  {p.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Big centered value */}
          <View style={{ paddingHorizontal: 20, marginBottom: 36, alignItems: "center" }}>
            {isLoading ? (
              <ActivityIndicator color={cardDef.iconColor} size="large" />
            ) : (
              <>
                <Text style={{ fontSize: 72, fontWeight: "900", color: "#fff", letterSpacing: -3 }}>
                  {value}
                </Text>
                {subValue ? (
                  <Text style={{ fontSize: 16, color: cardDef.iconColor, fontWeight: "600", marginTop: 6 }}>
                    {subValue}
                  </Text>
                ) : null}
                <View
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 4,
                    borderRadius: 8,
                    backgroundColor: `${cardDef.iconColor}20`,
                    marginTop: 10,
                  }}
                >
                  <Text style={{ fontSize: 12, color: cardDef.iconColor, fontWeight: "700" }}>
                    {PERIODS.find((p) => p.key === activePeriod)?.label.toUpperCase()}
                  </Text>
                </View>
              </>
            )}
          </View>

          {/* Breakdown */}
          {details.length > 0 && !isLoading && (
            <View style={{ paddingHorizontal: 20, marginBottom: 28 }}>
              <Text
                style={{ fontSize: 11, color: "#4A5568", fontWeight: "700", letterSpacing: 1, marginBottom: 12 }}
              >
                BREAKDOWN
              </Text>
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.05)",
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                  overflow: "hidden",
                }}
              >
                {details.map((row, i) => (
                  <View
                    key={i}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      borderBottomWidth: i < details.length - 1 ? 1 : 0,
                      borderBottomColor: "rgba(255,255,255,0.05)",
                    }}
                  >
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: row.color ?? "#fff",
                        marginRight: 12,
                      }}
                    />
                    <Text style={{ flex: 1, color: "#9CA3AF", fontSize: 14, fontWeight: "500" }}>
                      {row.label}
                    </Text>
                    <Text style={{ color: row.color ?? "#fff", fontSize: 16, fontWeight: "700" }}>
                      {row.value}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Period comparison */}
          <View style={{ paddingHorizontal: 20 }}>
            <Text
              style={{ fontSize: 11, color: "#4A5568", fontWeight: "700", letterSpacing: 1, marginBottom: 12 }}
            >
              PERIOD COMPARISON
            </Text>
            <View
              style={{
                backgroundColor: "rgba(255,255,255,0.05)",
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.08)",
                overflow: "hidden",
              }}
            >
              {PERIODS.map((p, i) => {
                const result = allPeriodResults[i];
                const pValue = result.data ? cardDef.getValue(result.data) : "—";
                const isActive = p.key === activePeriod;
                return (
                  <Pressable
                    key={p.key}
                    onPress={() => setActivePeriod(p.key)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      borderBottomWidth: i < PERIODS.length - 1 ? 1 : 0,
                      borderBottomColor: "rgba(255,255,255,0.05)",
                      backgroundColor: isActive ? `${cardDef.iconColor}15` : "transparent",
                    }}
                  >
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: isActive ? cardDef.iconColor : "#374151",
                        marginRight: 12,
                      }}
                    />
                    <Text
                      style={{
                        flex: 1,
                        color: isActive ? "#fff" : "#9CA3AF",
                        fontSize: 14,
                        fontWeight: isActive ? "700" : "500",
                      }}
                    >
                      {p.label}
                    </Text>
                    {result.isLoading ? (
                      <ActivityIndicator color="#4A5568" size="small" />
                    ) : (
                      <Text
                        style={{
                          color: isActive ? cardDef.iconColor : "#6B7280",
                          fontSize: 16,
                          fontWeight: "700",
                        }}
                      >
                        {pValue}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
    </Modal>
  );
}

export default function AdminDashboard() {
  const insets = useSafeAreaInsets();
  const invalidateSession = useInvalidateAdminSession();
  const { data: adminSession } = useAdminSession();
  const queryClient = useQueryClient();

  const [selectedCard, setSelectedCard] = useState<KPICardDef | null>(null);

  const {
    data: kpis,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["admin-kpis", "all"],
    queryFn: () => adminApi.get<KPIs>(`/api/admin/kpis?period=all`),
    refetchInterval: 30000,
  });

  const handleSignOut = async () => {
    await adminAuthClient.signOut();
    await invalidateSession();
    queryClient.clear();
    router.replace("/(tabs)" as any);
  };

  return (
    <LinearGradient colors={["#0D1117", "#0D1F2D"]} style={{ flex: 1 }}>
      <StatusBar style="light" />

      {selectedCard ? (
        <KPIDetailScreen cardDef={selectedCard} onClose={() => setSelectedCard(null)} />
      ) : null}

      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        testID="admin-dashboard"
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#00BFA5" />
        }
      >
        {/* Header */}
        <View
          style={{
            paddingTop: insets.top + 16,
            paddingHorizontal: 20,
            paddingBottom: 20,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View>
            <Text style={{ fontSize: 22, fontWeight: "800", color: "#fff", letterSpacing: -0.5 }}>
              Admin Console
            </Text>
            <Text style={{ fontSize: 12, color: "#4A5568", marginTop: 2 }}>
              {(adminSession?.user?.email as string) ?? null}
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleSignOut}
            testID="admin-signout-button"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: "rgba(255,107,107,0.15)",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: "rgba(255,107,107,0.3)",
            }}
          >
            <LogOut color="#FF6B6B" size={14} />
            <Text style={{ color: "#FF6B6B", fontSize: 13, fontWeight: "600" }}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Hint */}
        <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
          <Text style={{ fontSize: 11, color: "#4A5568", fontWeight: "600" }}>
            Tap any card for detailed stats
          </Text>
        </View>

        {isLoading ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator color="#00BFA5" size="large" testID="kpis-loading" />
          </View>
        ) : (
          <View style={{ paddingHorizontal: 16 }}>
            {/* KPI grid — 2 columns, driven by CARD_DEFS */}
            {Array.from({ length: Math.ceil(CARD_DEFS.length / 2) }, (_, rowIdx) => {
              const rowCards = CARD_DEFS.slice(rowIdx * 2, rowIdx * 2 + 2);
              return (
                <View key={rowIdx} style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
                  {rowCards.map((cardDef) => (
                    <StatCard
                      key={cardDef.id}
                      label={cardDef.label}
                      value={kpis ? cardDef.getValue(kpis) : "—"}
                      subValue={kpis && cardDef.getSubValue ? cardDef.getSubValue(kpis) : undefined}
                      icon={cardDef.icon}
                      iconColor={cardDef.iconColor}
                      bgColor={cardDef.bgColor}
                      onExpand={() => setSelectedCard(cardDef)}
                    />
                  ))}
                  {rowCards.length === 1 && <View style={{ flex: 1 }} />}
                </View>
              );
            })}

            {/* Quick Nav */}
            <Text
              style={{
                color: "#4A5568",
                fontSize: 12,
                fontWeight: "700",
                letterSpacing: 1,
                marginTop: 14,
                marginBottom: 12,
              }}
            >
              QUICK ACTIONS
            </Text>
            {[
              {
                label: "Manage Members",
                sub: "View, ban, or suspend users",
                tab: "members",
                icon: Users,
                color: "#00BFA5",
              },
              {
                label: "Coupon Codes",
                sub: "Create & manage discounts",
                tab: "coupons",
                icon: Tag,
                color: "#A78BFA",
              },
              {
                label: "Disputes",
                sub: `${kpis?.openDisputes ?? 0} need attention`,
                tab: "disputes",
                icon: AlertTriangle,
                color: "#FB923C",
              },
              {
                label: "Escrow",
                sub: "Release held payments",
                tab: "escrow",
                icon: ShieldCheck,
                color: "#00BFA5",
              },
            ].map(({ label, sub, tab, icon: Icon, color }) => (
              <TouchableOpacity
                key={tab}
                onPress={() => router.push(`/(admin)/${tab}` as any)}
                style={{
                  backgroundColor: "rgba(255,255,255,0.05)",
                  borderRadius: 14,
                  padding: 16,
                  flexDirection: "row",
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                  marginBottom: 8,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: `${color}20`,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 14,
                  }}
                >
                  <Icon color={color} size={20} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>{label}</Text>
                  <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 2 }}>{sub}</Text>
                </View>
                <ChevronRight color="#4A5568" size={18} />
              </TouchableOpacity>
            ))}

            {/* Recent Members */}
            {(kpis?.recentUsers?.length ?? 0) > 0 ? (
              <>
                <Text
                  style={{
                    color: "#4A5568",
                    fontSize: 12,
                    fontWeight: "700",
                    letterSpacing: 1,
                    marginTop: 20,
                    marginBottom: 12,
                  }}
                >
                  RECENT MEMBERS
                </Text>
                {kpis!.recentUsers.map((user: KPIs["recentUsers"][number]) => (
                  <View
                    key={user.id}
                    style={{
                      backgroundColor: "rgba(255,255,255,0.04)",
                      borderRadius: 12,
                      padding: 14,
                      flexDirection: "row",
                      alignItems: "center",
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.06)",
                      marginBottom: 6,
                    }}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: "#00BFA5",
                        alignItems: "center",
                        justifyContent: "center",
                        marginRight: 12,
                      }}
                    >
                      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                        {user.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}>{user.name}</Text>
                      <Text style={{ color: "#6B7280", fontSize: 12 }}>{user.email}</Text>
                    </View>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor:
                          user.status === "active" ? "rgba(0,191,165,0.2)" : "rgba(251,146,60,0.2)",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "600",
                          color: user.status === "active" ? "#00BFA5" : "#FB923C",
                        }}
                      >
                        {user.status}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            ) : null}
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}
