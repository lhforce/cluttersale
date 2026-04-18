import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { AlertTriangle, X, ChevronLeft, User, ShoppingBag } from "lucide-react-native";
import { router } from "expo-router";
import { adminApi } from "@/lib/api/admin-api";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface Dispute {
  id: string;
  reason: string;
  description: string | null;
  status: string;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
  listing: { id: string; title: string; currentBid: number | null };
  buyer: { id: string; name: string; email: string };
  seller: { id: string; name: string; email: string };
}

interface DisputesResponse {
  disputes: Dispute[];
  total: number;
}

const STATUS_FILTERS = [
  "all",
  "open",
  "investigating",
  "resolved_buyer",
  "resolved_seller",
  "closed",
];

const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  investigating: "Investigating",
  resolved_buyer: "Resolved (Buyer)",
  resolved_seller: "Resolved (Seller)",
  closed: "Closed",
};

const STATUS_COLORS: Record<string, string> = {
  open: "#EF4444",
  investigating: "#FB923C",
  resolved_buyer: "#00BFA5",
  resolved_seller: "#00BFA5",
  closed: "#6B7280",
};

export default function DisputesScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
  const [resolution, setResolution] = useState("");

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["admin-disputes", statusFilter],
    queryFn: () =>
      adminApi.get<DisputesResponse>(
        `/api/admin/disputes?status=${
          statusFilter === "all" ? "" : statusFilter
        }&limit=50`
      ),
  });

  const resolveDispute = useMutation({
    mutationFn: ({
      id,
      status,
      resolution: res,
    }: {
      id: string;
      status: string;
      resolution?: string;
    }) => adminApi.put(`/api/admin/disputes/${id}`, { status, resolution: res }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-disputes"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      setSelectedDispute(null);
      setResolution("");
    },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  const handleResolve = (status: string) => {
    if (!selectedDispute) return;
    resolveDispute.mutate({
      id: selectedDispute.id,
      status,
      resolution: resolution || undefined,
    });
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
          <TouchableOpacity onPress={() => router.back()} testID="disputes-back-button">
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#fff" }}>
            Disputes
          </Text>
          <View
            style={{
              marginLeft: "auto",
              backgroundColor: "rgba(239,68,68,0.2)",
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: "#EF4444", fontSize: 12, fontWeight: "700" }}>
              {data?.disputes?.filter((d: Dispute) => d.status === "open").length ?? 0}{" "}
              open
            </Text>
          </View>
        </View>

        {/* Filter */}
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
                    statusFilter === f ? "#EF4444" : "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderColor:
                    statusFilter === f ? "#EF4444" : "rgba(255,255,255,0.1)",
                }}
              >
                <Text
                  style={{
                    color: statusFilter === f ? "#fff" : "#6B7280",
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  {f === "all" ? "All" : (STATUS_LABELS[f] ?? f)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* List */}
      <ScrollView
        style={{ flex: 1, paddingHorizontal: 16 }}
        testID="disputes-list"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor="#EF4444"
          />
        }
      >
        {isLoading ? (
          <ActivityIndicator
            color="#EF4444"
            style={{ marginTop: 40 }}
            testID="disputes-loading"
          />
        ) : (data?.disputes?.length ?? 0) === 0 ? (
          <View style={{ alignItems: "center", marginTop: 80 }}>
            <AlertTriangle color="#4A5568" size={48} />
            <Text style={{ color: "#4A5568", marginTop: 16, fontSize: 16 }}>
              No disputes found
            </Text>
          </View>
        ) : (
          data!.disputes.map((dispute: Dispute) => (
            <TouchableOpacity
              key={dispute.id}
              onPress={() => {
                setSelectedDispute(dispute);
                setResolution(dispute.resolution ?? "");
              }}
              style={{
                backgroundColor: "rgba(255,255,255,0.05)",
                borderRadius: 14,
                padding: 16,
                borderWidth: 1,
                borderColor:
                  dispute.status === "open"
                    ? "rgba(239,68,68,0.3)"
                    : "rgba(255,255,255,0.08)",
                marginBottom: 10,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 14,
                    fontWeight: "700",
                    flex: 1,
                  }}
                  numberOfLines={1}
                >
                  {dispute.listing.title}
                </Text>
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 6,
                    marginLeft: 8,
                    backgroundColor: `${STATUS_COLORS[dispute.status] ?? "#6B7280"}20`,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: STATUS_COLORS[dispute.status] ?? "#6B7280",
                    }}
                  >
                    {STATUS_LABELS[dispute.status] ?? dispute.status}
                  </Text>
                </View>
              </View>

              <Text
                style={{
                  color: "#9CA3AF",
                  fontSize: 13,
                  marginBottom: 10,
                  fontStyle: "italic",
                }}
              >
                {`"${dispute.reason}"`}
              </Text>

              <View style={{ flexDirection: "row", gap: 16 }}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <ShoppingBag color="#00BFA5" size={13} />
                  <Text style={{ color: "#6B7280", fontSize: 12 }}>
                    Buyer: {dispute.buyer.name}
                  </Text>
                </View>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <User color="#FB923C" size={13} />
                  <Text style={{ color: "#6B7280", fontSize: 12 }}>
                    Seller: {dispute.seller.name}
                  </Text>
                </View>
              </View>

              <Text style={{ color: "#4A5568", fontSize: 11, marginTop: 8 }}>
                Filed: {new Date(dispute.createdAt).toLocaleDateString()}
                {dispute.listing.currentBid
                  ? ` • $${dispute.listing.currentBid}`
                  : null}
              </Text>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Resolve Modal */}
      <Modal visible={!!selectedDispute} transparent animationType="slide">
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: "#161B22",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
                Resolve Dispute
              </Text>
              <TouchableOpacity onPress={() => setSelectedDispute(null)}>
                <X color="#6B7280" size={22} />
              </TouchableOpacity>
            </View>

            {selectedDispute ? (
              <>
                <View
                  style={{
                    backgroundColor: "rgba(255,255,255,0.05)",
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 16,
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "700",
                      fontSize: 14,
                      marginBottom: 4,
                    }}
                  >
                    {selectedDispute.listing.title}
                  </Text>
                  <Text style={{ color: "#9CA3AF", fontSize: 13 }}>
                    Buyer: {selectedDispute.buyer.name} vs Seller:{" "}
                    {selectedDispute.seller.name}
                  </Text>
                  <Text
                    style={{
                      color: "#9CA3AF",
                      fontSize: 13,
                      marginTop: 4,
                      fontStyle: "italic",
                    }}
                  >
                    {`"${selectedDispute.reason}"`}
                  </Text>
                </View>

                <Text
                  style={{
                    color: "#6B7280",
                    fontSize: 12,
                    fontWeight: "700",
                    letterSpacing: 1,
                    marginBottom: 8,
                  }}
                >
                  RESOLUTION NOTES (OPTIONAL)
                </Text>
                <TextInput
                  value={resolution}
                  onChangeText={setResolution}
                  placeholder="Add resolution notes..."
                  placeholderTextColor="#4A5568"
                  multiline
                  numberOfLines={3}
                  testID="dispute-resolution-input"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.08)",
                    borderRadius: 10,
                    padding: 12,
                    color: "#fff",
                    fontSize: 14,
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.12)",
                    marginBottom: 16,
                    minHeight: 80,
                    textAlignVertical: "top",
                  }}
                />

                <View style={{ gap: 10 }}>
                  {selectedDispute.status !== "investigating" ? (
                    <TouchableOpacity
                      onPress={() => handleResolve("investigating")}
                      style={{
                        backgroundColor: "rgba(251,146,60,0.2)",
                        borderRadius: 12,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: "rgba(251,146,60,0.4)",
                      }}
                    >
                      <Text
                        style={{
                          color: "#FB923C",
                          fontWeight: "700",
                          textAlign: "center",
                        }}
                      >
                        {"🔍 Mark as Investigating"}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <TouchableOpacity
                      onPress={() => handleResolve("resolved_buyer")}
                      style={{
                        flex: 1,
                        backgroundColor: "rgba(0,191,165,0.2)",
                        borderRadius: 12,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: "rgba(0,191,165,0.4)",
                      }}
                    >
                      <Text
                        style={{
                          color: "#00BFA5",
                          fontWeight: "700",
                          textAlign: "center",
                          fontSize: 13,
                        }}
                      >
                        Favor Buyer
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleResolve("resolved_seller")}
                      style={{
                        flex: 1,
                        backgroundColor: "rgba(96,165,250,0.2)",
                        borderRadius: 12,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: "rgba(96,165,250,0.4)",
                      }}
                    >
                      <Text
                        style={{
                          color: "#60A5FA",
                          fontWeight: "700",
                          textAlign: "center",
                          fontSize: 13,
                        }}
                      >
                        Favor Seller
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleResolve("closed")}
                    style={{
                      backgroundColor: "rgba(107,114,128,0.2)",
                      borderRadius: 12,
                      padding: 14,
                      borderWidth: 1,
                      borderColor: "rgba(107,114,128,0.4)",
                    }}
                  >
                    <Text
                      style={{
                        color: "#9CA3AF",
                        fontWeight: "700",
                        textAlign: "center",
                      }}
                    >
                      Close Dispute
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
            <View style={{ height: 20 }} />
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}
