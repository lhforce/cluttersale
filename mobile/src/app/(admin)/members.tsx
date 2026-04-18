import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { Search, ChevronLeft } from "lucide-react-native";
import { router } from "expo-router";
import { adminApi } from "@/lib/api/admin-api";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface User {
  id: string;
  name: string;
  email: string;
  status: string;
  rating: number;
  completedDeals: number;
  balance: number;
  createdAt: string;
  _count: {
    listings: number;
    bids: number;
    disputesAsBuyer: number;
    disputesAsSeller: number;
  };
}

interface UsersResponse {
  users: User[];
  total: number;
}

const STATUS_FILTERS = ["all", "active", "suspended", "banned"];

export default function MembersScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["admin-users", debouncedSearch, statusFilter],
    queryFn: () =>
      adminApi.get<UsersResponse>(
        `/api/admin/users?search=${debouncedSearch}&status=${
          statusFilter === "all" ? "" : statusFilter
        }&limit=50`
      ),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApi.put(`/api/admin/users/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
    },
  });

  const showActions = (user: User) => {
    const options = (
      [
        user.status !== "active" ? { label: "Activate", status: "active", icon: "✅" } : null,
        user.status !== "suspended" ? { label: "Suspend", status: "suspended", icon: "⚠️" } : null,
        user.status !== "banned" ? { label: "Ban", status: "banned", icon: "🚫" } : null,
      ] as Array<{ label: string; status: string; icon: string } | null>
    ).filter((o): o is { label: string; status: string; icon: string } => o !== null);

    Alert.alert(`${user.name}`, `Current status: ${user.status}`, [
      ...options.map(({ label, status, icon }) => ({
        text: `${icon} ${label}`,
        style: status === "banned" ? ("destructive" as const) : ("default" as const),
        onPress: () =>
          Alert.alert("Confirm", `${label} ${user.name}?`, [
            { text: "Cancel", style: "cancel" },
            {
              text: "Confirm",
              onPress: () => updateStatus.mutate({ id: user.id, status }),
            },
          ]),
      })),
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const getStatusColor = (status: string) => {
    if (status === "active") return "#00BFA5";
    if (status === "suspended") return "#FB923C";
    return "#EF4444";
  };

  return (
    <LinearGradient colors={["#0D1117", "#0D1F2D"]} style={{ flex: 1 }}>
      <StatusBar style="light" />

      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 20,
          paddingBottom: 16,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <TouchableOpacity onPress={() => router.back()} testID="members-back-button">
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#fff" }}>
            Members
          </Text>
          <View
            style={{
              marginLeft: "auto",
              backgroundColor: "rgba(0,191,165,0.2)",
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: "#00BFA5", fontSize: 12, fontWeight: "700" }}>
              {data?.total ?? 0} total
            </Text>
          </View>
        </View>

        {/* Search */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "rgba(255,255,255,0.08)",
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.1)",
            marginBottom: 12,
          }}
        >
          <Search color="#6B7280" size={16} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name or email..."
            placeholderTextColor="#4A5568"
            testID="members-search-input"
            style={{ flex: 1, color: "#fff", fontSize: 14, marginLeft: 10 }}
          />
        </View>

        {/* Filter tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            {STATUS_FILTERS.map((f) => (
              <TouchableOpacity
                key={f}
                onPress={() => setStatusFilter(f)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 6,
                  borderRadius: 20,
                  backgroundColor:
                    statusFilter === f ? "#00BFA5" : "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderColor:
                    statusFilter === f ? "#00BFA5" : "rgba(255,255,255,0.1)",
                }}
              >
                <Text
                  style={{
                    color: statusFilter === f ? "#fff" : "#6B7280",
                    fontSize: 13,
                    fontWeight: "600",
                    textTransform: "capitalize",
                  }}
                >
                  {f}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* List */}
      <ScrollView
        style={{ flex: 1, paddingHorizontal: 16 }}
        testID="members-list"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor="#00BFA5"
          />
        }
      >
        {isLoading ? (
          <ActivityIndicator
            color="#00BFA5"
            style={{ marginTop: 40 }}
            testID="members-loading"
          />
        ) : (data?.users?.length ?? 0) === 0 ? (
          <Text
            style={{
              color: "#4A5568",
              textAlign: "center",
              marginTop: 60,
              fontSize: 15,
            }}
          >
            No members found
          </Text>
        ) : (
          data!.users.map((user: User) => (
            <TouchableOpacity
              key={user.id}
              onPress={() => showActions(user)}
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
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: "rgba(0,191,165,0.2)",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <Text
                  style={{ color: "#00BFA5", fontWeight: "800", fontSize: 16 }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>
                  {user.name}
                </Text>
                <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 2 }}>
                  {user.email}
                </Text>
                <View
                  style={{ flexDirection: "row", gap: 12, marginTop: 6 }}
                >
                  <Text style={{ color: "#4A5568", fontSize: 11 }}>
                    {"⭐"} {user.rating.toFixed(1)}
                  </Text>
                  <Text style={{ color: "#4A5568", fontSize: 11 }}>
                    {"🔨"} {user._count.listings} listings
                  </Text>
                  <Text style={{ color: "#4A5568", fontSize: 11 }}>
                    {"✅"} {user.completedDeals} deals
                  </Text>
                </View>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 8,
                  backgroundColor: `${getStatusColor(user.status)}20`,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: getStatusColor(user.status),
                    textTransform: "capitalize",
                  }}
                >
                  {user.status}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}
