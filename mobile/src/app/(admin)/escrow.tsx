import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { ShieldCheck, X, ChevronLeft, User, ShoppingBag, AlertCircle } from "lucide-react-native";
import { router } from "expo-router";
import { adminApi } from "@/lib/api/admin-api";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface EscrowListing {
  id: string;
  title: string;
  currentBid: number | null;
  stripePaymentIntentId: string | null;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
  winnerId: string | null;
  updatedAt: string;
  seller: { id: string; name: string; email: string };
  bids: Array<{
    amount: number;
    bidder: { id: string; name: string; email: string };
  }>;
}

interface EscrowResponse {
  listings: EscrowListing[];
}

export default function EscrowScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<EscrowListing | null>(null);
  const [confirmAction, setConfirmAction] = useState<"buyer" | "seller" | null>(null);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["admin-escrow"],
    queryFn: () => adminApi.get<EscrowResponse>("/api/admin/escrow"),
  });

  const releaseMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "buyer" | "seller" }) =>
      adminApi.post(`/api/admin/escrow/${id}/release-to-${action}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-escrow"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      setSelected(null);
      setConfirmAction(null);
    },
    onError: () => {
      setConfirmAction(null);
    },
  });

  const handleRelease = (action: "buyer" | "seller") => {
    if (!selected) return;
    releaseMutation.mutate({ id: selected.id, action });
  };

  const listings = data?.listings ?? [];

  return (
    <LinearGradient colors={["#0D1117", "#0D1F2D"]} style={{ flex: 1 }}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <TouchableOpacity onPress={() => router.back()} testID="escrow-back-button">
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#fff" }}>Escrow</Text>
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
              {listings.length} held
            </Text>
          </View>
        </View>
        <Text style={{ color: "#4A5568", fontSize: 13 }}>
          Payments authorized but not yet captured
        </Text>
      </View>

      {/* List */}
      <ScrollView
        style={{ flex: 1, paddingHorizontal: 16 }}
        testID="escrow-list"
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#00BFA5" />
        }
      >
        {isLoading ? (
          <ActivityIndicator color="#00BFA5" style={{ marginTop: 40 }} testID="escrow-loading" />
        ) : listings.length === 0 ? (
          <View style={{ alignItems: "center", marginTop: 80 }}>
            <ShieldCheck color="#4A5568" size={48} />
            <Text style={{ color: "#4A5568", marginTop: 16, fontSize: 16 }}>
              No funds in escrow
            </Text>
            <Text style={{ color: "#374151", marginTop: 6, fontSize: 13, textAlign: "center" }}>
              Escrowed payments appear here after buyers authorize payment
            </Text>
          </View>
        ) : (
          listings.map((listing: EscrowListing) => {
            const buyer = listing.bids[0]?.bidder;
            const amount = listing.currentBid ?? 0;
            const fee = Math.round(amount * 0.1 * 100) / 100;
            const total = amount + fee;
            const daysHeld = Math.floor(
              (Date.now() - new Date(listing.updatedAt).getTime()) / (1000 * 60 * 60 * 24)
            );

            return (
              <TouchableOpacity
                key={listing.id}
                onPress={() => setSelected(listing)}
                testID={`escrow-item-${listing.id}`}
                style={{
                  backgroundColor: "rgba(255,255,255,0.05)",
                  borderRadius: 14,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: "rgba(0,191,165,0.2)",
                  marginBottom: 10,
                }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                  <Text style={{ color: "#fff", fontSize: 14, fontWeight: "700", flex: 1, marginRight: 8 }} numberOfLines={1}>
                    {listing.title}
                  </Text>
                  <Text style={{ color: "#00BFA5", fontSize: 16, fontWeight: "800" }}>
                    ${total.toFixed(2)}
                  </Text>
                </View>

                <View style={{ flexDirection: "row", gap: 16, marginBottom: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <ShoppingBag color="#00BFA5" size={12} />
                    <Text style={{ color: "#6B7280", fontSize: 12 }}>
                      Buyer: {buyer?.name ?? "Unknown"}
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <User color="#FB923C" size={12} />
                    <Text style={{ color: "#6B7280", fontSize: 12 }}>
                      Seller: {listing.seller.name}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: "#374151", fontSize: 11 }}>
                    {listing.buyerConfirmed ? "Buyer confirmed" : "Awaiting buyer"}
                    {" · "}
                    {listing.sellerConfirmed ? "Seller confirmed" : "Awaiting seller"}
                  </Text>
                  <Text style={{ color: daysHeld >= 5 ? "#EF4444" : "#4A5568", fontSize: 11 }}>
                    {daysHeld === 0 ? "Today" : `${daysHeld}d held`}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Detail Modal */}
      <Modal visible={!!selected} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: "#161B22",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>Release Escrow</Text>
              <TouchableOpacity onPress={() => setSelected(null)} testID="escrow-modal-close">
                <X color="#6B7280" size={22} />
              </TouchableOpacity>
            </View>

            {selected ? (
              <>
                {/* Summary card */}
                <View
                  style={{
                    backgroundColor: "rgba(255,255,255,0.05)",
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 16,
                    borderWidth: 1,
                    borderColor: "rgba(0,191,165,0.15)",
                  }}
                >
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15, marginBottom: 4 }}>
                    {selected.title}
                  </Text>
                  <Text style={{ color: "#9CA3AF", fontSize: 13, marginBottom: 2 }}>
                    Buyer: {selected.bids[0]?.bidder.name ?? "Unknown"} ({selected.bids[0]?.bidder.email ?? ""})
                  </Text>
                  <Text style={{ color: "#9CA3AF", fontSize: 13, marginBottom: 8 }}>
                    Seller: {selected.seller.name} ({selected.seller.email})
                  </Text>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: "#6B7280", fontSize: 13 }}>Winning bid</Text>
                    <Text style={{ color: "#fff", fontSize: 13, fontWeight: "600" }}>${(selected.currentBid ?? 0).toFixed(2)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
                    <Text style={{ color: "#6B7280", fontSize: 13 }}>Platform fee (10%)</Text>
                    <Text style={{ color: "#6B7280", fontSize: 13 }}>${(Math.round((selected.currentBid ?? 0) * 0.1 * 100) / 100).toFixed(2)}</Text>
                  </View>
                  <View
                    style={{
                      borderTopWidth: 1,
                      borderTopColor: "rgba(255,255,255,0.08)",
                      marginTop: 8,
                      paddingTop: 8,
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text style={{ color: "#fff", fontWeight: "700" }}>Total held</Text>
                    <Text style={{ color: "#00BFA5", fontWeight: "800" }}>
                      ${((selected.currentBid ?? 0) * 1.1).toFixed(2)}
                    </Text>
                  </View>
                </View>

                {/* Warning */}
                <View
                  style={{
                    flexDirection: "row",
                    gap: 8,
                    backgroundColor: "rgba(251,146,60,0.1)",
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 16,
                    borderWidth: 1,
                    borderColor: "rgba(251,146,60,0.2)",
                  }}
                >
                  <AlertCircle color="#FB923C" size={16} />
                  <Text style={{ color: "#FB923C", fontSize: 12, flex: 1, lineHeight: 18 }}>
                    This action is irreversible. "Release to Buyer" voids the payment — buyer's card is never charged. "Release to Seller" charges the buyer and pays the seller.
                  </Text>
                </View>

                {/* Action buttons */}
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Pressable
                      testID="release-to-buyer-button"
                      onPress={() => {
                        setConfirmAction("buyer");
                        handleRelease("buyer");
                      }}
                      disabled={releaseMutation.isPending}
                      style={{
                        flex: 1,
                        backgroundColor: releaseMutation.isPending ? "rgba(239,68,68,0.1)" : "rgba(239,68,68,0.2)",
                        borderRadius: 12,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: "rgba(239,68,68,0.4)",
                        alignItems: "center",
                      }}
                    >
                      {releaseMutation.isPending && confirmAction === "buyer" ? (
                        <ActivityIndicator color="#EF4444" size="small" />
                      ) : (
                        <>
                          <Text style={{ color: "#EF4444", fontWeight: "800", fontSize: 13 }}>Release to Buyer</Text>
                          <Text style={{ color: "#EF4444", fontSize: 11, opacity: 0.7, marginTop: 2 }}>Void payment</Text>
                        </>
                      )}
                    </Pressable>

                    <Pressable
                      testID="release-to-seller-button"
                      onPress={() => {
                        setConfirmAction("seller");
                        handleRelease("seller");
                      }}
                      disabled={releaseMutation.isPending}
                      style={{
                        flex: 1,
                        backgroundColor: releaseMutation.isPending ? "rgba(0,191,165,0.1)" : "rgba(0,191,165,0.2)",
                        borderRadius: 12,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: "rgba(0,191,165,0.4)",
                        alignItems: "center",
                      }}
                    >
                      {releaseMutation.isPending && confirmAction === "seller" ? (
                        <ActivityIndicator color="#00BFA5" size="small" />
                      ) : (
                        <>
                          <Text style={{ color: "#00BFA5", fontWeight: "800", fontSize: 13 }}>Release to Seller</Text>
                          <Text style={{ color: "#00BFA5", fontSize: 11, opacity: 0.7, marginTop: 2 }}>Charge &amp; pay out</Text>
                        </>
                      )}
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => setSelected(null)}
                    style={{
                      backgroundColor: "rgba(255,255,255,0.05)",
                      borderRadius: 12,
                      padding: 14,
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.08)",
                    }}
                  >
                    <Text style={{ color: "#6B7280", fontWeight: "600", textAlign: "center" }}>Cancel</Text>
                  </Pressable>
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
