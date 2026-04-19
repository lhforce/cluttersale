import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Pressable,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
} from "lucide-react-native";
import { adminApi } from "@/lib/api/admin-api";
import { adminAuthClient } from "@/lib/auth/admin-auth-client";
import { useAdminSession, useInvalidateAdminSession } from "@/lib/auth/use-admin-session";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Period = "all" | "day" | "week" | "month" | "year";

const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "All" },
  { key: "day", label: "Today" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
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

function StatCard({
  label,
  value,
  subValue,
  icon: Icon,
  iconColor,
  bgColor,
  period,
  onPeriodChange,
  activePeriod,
}: {
  label: string;
  value: string | number;
  subValue?: string;
  icon: any;
  iconColor: string;
  bgColor: string;
  period: Period;
  activePeriod: Period;
  onPeriodChange: (p: Period) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Pressable
      onPress={() => setExpanded((v) => !v)}
      style={{
        flex: 1,
        backgroundColor: "rgba(255,255,255,0.05)",
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: expanded ? iconColor + "60" : "rgba(255,255,255,0.08)",
      }}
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
      <Text style={{ fontSize: 24, fontWeight: "800", color: "#fff" }}>
        {value}
      </Text>
      <Text
        style={{ fontSize: 12, color: "#6B7280", marginTop: 2, fontWeight: "500" }}
      >
        {label}
      </Text>
      {subValue ? (
        <Text style={{ fontSize: 11, color: "#00BFA5", marginTop: 4 }}>
          {subValue}
        </Text>
      ) : null}

      {expanded ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 10 }}>
          {PERIODS.map((p) => (
            <Pressable
              key={p.key}
              onPress={(e) => {
                onPeriodChange(p.key);
              }}
              style={{
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 6,
                backgroundColor:
                  activePeriod === p.key ? iconColor + "30" : "rgba(255,255,255,0.07)",
                borderWidth: 1,
                borderColor:
                  activePeriod === p.key ? iconColor : "rgba(255,255,255,0.1)",
              }}
              testID={`period-${p.key}`}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "700",
                  color: activePeriod === p.key ? iconColor : "#6B7280",
                }}
              >
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text style={{ fontSize: 9, color: "#374151", marginTop: 6, fontWeight: "600", letterSpacing: 0.5 }}>
        {activePeriod === "all" ? "ALL TIME" : PERIODS.find((p) => p.key === activePeriod)?.label.toUpperCase()}  ▾
      </Text>
    </Pressable>
  );
}

export default function AdminDashboard() {
  const insets = useSafeAreaInsets();
  const invalidateSession = useInvalidateAdminSession();
  const { data: adminSession } = useAdminSession();
  const queryClient = useQueryClient();

  const [period, setPeriod] = useState<Period>("all");

  const {
    data: kpis,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["admin-kpis", period],
    queryFn: () => adminApi.get<KPIs>(`/api/admin/kpis?period=${period}`),
    refetchInterval: 30000,
  });

  const handleSignOut = async () => {
    await adminAuthClient.signOut();
    await invalidateSession();
    queryClient.clear();
    router.replace("/(tabs)" as any);
  };

  const cardProps = (p: Period) => ({
    period,
    activePeriod: p,
    onPeriodChange: (newPeriod: Period) => setPeriod(newPeriod),
  });

  return (
    <LinearGradient colors={["#0D1117", "#0D1F2D"]} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        testID="admin-dashboard"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor="#00BFA5"
          />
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
            <Text
              style={{
                fontSize: 22,
                fontWeight: "800",
                color: "#fff",
                letterSpacing: -0.5,
              }}
            >
              Admin Console
            </Text>
            <Text style={{ fontSize: 12, color: "#4A5568", marginTop: 2 }}>
              {adminSession?.user?.email ?? ""}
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
            <Text style={{ color: "#FF6B6B", fontSize: 13, fontWeight: "600" }}>
              Sign Out
            </Text>
          </TouchableOpacity>
        </View>

        {/* Global period hint */}
        <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
          <Text style={{ fontSize: 11, color: "#4A5568", fontWeight: "600" }}>
            Tap any card to change its time filter
          </Text>
        </View>

        {isLoading ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator color="#00BFA5" size="large" testID="kpis-loading" />
          </View>
        ) : (
          <View style={{ paddingHorizontal: 16 }}>
            {/* Row 1: Users + Revenue */}
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
              <StatCard
                label="Total Members"
                value={kpis?.totalUsers ?? 0}
                subValue={`${kpis?.activeUsers ?? 0} active`}
                icon={Users}
                iconColor="#00BFA5"
                bgColor="rgba(0,191,165,0.15)"
                {...cardProps(period)}
              />
              <StatCard
                label="Platform Revenue"
                value={`$${(kpis?.totalRevenue ?? 0).toFixed(0)}`}
                subValue="10% fee"
                icon={DollarSign}
                iconColor="#F6D860"
                bgColor="rgba(246,216,96,0.15)"
                {...cardProps(period)}
              />
            </View>

            {/* Row 2: Listings + Disputes */}
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
              <StatCard
                label="Total Listings"
                value={kpis?.totalListings ?? 0}
                subValue={`${kpis?.activeListings ?? 0} live`}
                icon={Package}
                iconColor="#60A5FA"
                bgColor="rgba(96,165,250,0.15)"
                {...cardProps(period)}
              />
              <StatCard
                label="Open Disputes"
                value={kpis?.openDisputes ?? 0}
                subValue={`${kpis?.totalDisputes ?? 0} total`}
                icon={AlertTriangle}
                iconColor="#FB923C"
                bgColor="rgba(251,146,60,0.15)"
                {...cardProps(period)}
              />
            </View>

            {/* Row 3: Coupons + Bids */}
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
              <StatCard
                label="Active Coupons"
                value={kpis?.activeCoupons ?? 0}
                icon={Tag}
                iconColor="#A78BFA"
                bgColor="rgba(167,139,250,0.15)"
                {...cardProps(period)}
              />
              <StatCard
                label="Total Bids"
                value={kpis?.totalBids ?? 0}
                icon={TrendingUp}
                iconColor="#34D399"
                bgColor="rgba(52,211,153,0.15)"
                {...cardProps(period)}
              />
            </View>

            {/* Row 4: Total Sales */}
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
              <StatCard
                label="Total Sales"
                value={kpis?.totalSales ?? 0}
                subValue="completed listings"
                icon={ShoppingBag}
                iconColor="#F472B6"
                bgColor="rgba(244,114,182,0.15)"
                {...cardProps(period)}
              />
              <View style={{ flex: 1 }} />
            </View>

            {/* Quick Nav */}
            <Text
              style={{
                color: "#4A5568",
                fontSize: 12,
                fontWeight: "700",
                letterSpacing: 1,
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
                  <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>
                    {label}
                  </Text>
                  <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 2 }}>
                    {sub}
                  </Text>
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
                      <Text
                        style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}
                      >
                        {user.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}
                      >
                        {user.name}
                      </Text>
                      <Text style={{ color: "#6B7280", fontSize: 12 }}>
                        {user.email}
                      </Text>
                    </View>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor:
                          user.status === "active"
                            ? "rgba(0,191,165,0.2)"
                            : "rgba(251,146,60,0.2)",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "600",
                          color:
                            user.status === "active" ? "#00BFA5" : "#FB923C",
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
