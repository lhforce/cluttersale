import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ShieldCheck, Clock, MapPin, Package, AlertTriangle } from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { formatMoney } from "@/lib/format";
import { api } from "@/lib/api/api";
import { transformListing } from "@/lib/utils/transform";
import type { BackendListing } from "@/lib/utils/transform";
import { authClient } from "@/lib/auth/auth-client";

export default function SoldScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [showNoShowModal, setShowNoShowModal] = useState<boolean>(false);

  const { data, isLoading } = useQuery({
    queryKey: ["listing", id],
    queryFn: () => api.get<{ listing: BackendListing }>(`/api/listings/${id}`),
    refetchInterval: 10000, // poll while waiting for buyer to pay
  });

  const listing = data ? transformListing(data.listing) : null;

  const noShowMutation = useMutation({
    mutationFn: async () => {
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      const r = await fetch(`${baseUrl}/api/listings/${id}/no-show`, {
        method: "POST",
        credentials: "include",
        headers: { Cookie: authClient.getCookie() },
      });
      const json = await r.json() as { data?: { sellerCredit: number; penalty: number } };
      if (!json.data) throw new Error("Failed");
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listing", id] });
      setShowNoShowModal(false);
    },
  });

  if (isLoading || !listing) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={COLORS.teal} size="large" testID="sold-loading" />
      </View>
    );
  }

  const winner = listing.bids[0];
  const winningBid = listing.currentBid;
  const fee = Math.round(winningBid * 0.1 * 100) / 100;
  const payout = Math.round(winningBid * 0.9 * 100) / 100;
  const isNoShow = listing.status === "no_show";
  const isNoShowPending = listing.status === "no_show_pending";
  const isPaid = listing.status === "paid" || listing.status === "completed";

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      {/* Header */}
      <LinearGradient
        colors={
          isPaid ? [COLORS.teal, COLORS.tealDark]
          : isNoShow ? ["#B71C1C", "#7F0000"]
          : isNoShowPending ? ["#F59E0B", "#D97706"]
          : ["#1A2332", "#0D1F2D"]
        }
        style={{ paddingBottom: 24, paddingTop: insets.top + 8 }}
      >
        <View style={{ paddingHorizontal: 20 }}>
          <Pressable onPress={() => router.back()} testID="sold-back-button" style={{ marginBottom: 16 }}>
            <ArrowLeft color="rgba(255,255,255,0.7)" size={22} />
          </Pressable>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: "rgba(255,255,255,0.6)", letterSpacing: 1.5 }}>
              {isPaid ? "PAYMENT RECEIVED" : isNoShow ? "NO-SHOW REPORTED" : isNoShowPending ? "NO-SHOW REPORTED" : "ITEM SOLD"}
            </Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: "#fff" }}>
            {isPaid ? "Funds in escrow! \uD83D\uDD12" : isNoShow ? "No-show reported" : isNoShowPending ? "Waiting for buyer response" : "Your item sold! \uD83C\uDF89"}
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, marginTop: 4 }}>
            {isPaid
              ? "Arrange pickup \u2014 funds release when both confirm"
              : isNoShow
              ? "Penalty applied \u2014 5% credited to your account"
              : isNoShowPending
              ? "Buyer has 24 hours to dispute this claim"
              : "Waiting for buyer to complete payment"}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        {/* Item summary */}
        <View style={{
          backgroundColor: "#fff", borderRadius: 16, padding: 16,
          borderWidth: 1, borderColor: COLORS.line, marginBottom: 16,
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <View style={{
              width: 40, height: 40, borderRadius: 10,
              backgroundColor: COLORS.tealLight, alignItems: "center", justifyContent: "center",
            }}>
              <Package color={COLORS.teal} size={20} />
            </View>
            <Text style={{ flex: 1, fontWeight: "800", color: COLORS.ink, fontSize: 15 }} numberOfLines={2}>
              {listing.title}
            </Text>
          </View>

          {/* Bid & payout breakdown */}
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: COLORS.inkSoft, fontSize: 14 }}>Winning bid</Text>
              <Text style={{ color: COLORS.ink, fontWeight: "700", fontSize: 14 }}>{formatMoney(winningBid)}</Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: COLORS.muted, fontSize: 13 }}>Platform fee (10%)</Text>
              <Text style={{ color: COLORS.muted, fontSize: 13 }}>{"\u2212"}{formatMoney(fee)}</Text>
            </View>
            <View style={{
              borderTopWidth: 1, borderTopColor: COLORS.line,
              marginTop: 6, paddingTop: 10,
              flexDirection: "row", justifyContent: "space-between",
            }}>
              <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 15 }}>Your payout</Text>
              <Text style={{ fontWeight: "800", color: COLORS.green, fontSize: 17 }}>{formatMoney(payout)}</Text>
            </View>
          </View>
        </View>

        {/* Winner card */}
        {winner ? (
          <View style={{
            backgroundColor: "#fff", borderRadius: 16, padding: 16,
            borderWidth: 1, borderColor: COLORS.line, marginBottom: 16,
          }}>
            <Text style={{ fontWeight: "700", color: COLORS.inkSoft, fontSize: 12, letterSpacing: 1, marginBottom: 10 }}>
              WINNING BUYER
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{
                width: 44, height: 44, borderRadius: 22,
                backgroundColor: COLORS.tealLight, alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ color: COLORS.tealDark, fontWeight: "800", fontSize: 18 }}>
                  {(winner.bidderName ?? "?")[0].toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 15 }}>
                  {winner.bidderName ?? "Buyer"}
                </Text>
                <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>
                  {"\u2B50"} {winner.bidderRating?.toFixed(1) ?? "5.0"} {"\u00B7"} Winning bid {formatMoney(winner.amount)}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Pickup address */}
        {listing.pickupAddress ? (
          <View style={{
            backgroundColor: "#fff", borderRadius: 16, padding: 14,
            borderWidth: 1, borderColor: COLORS.line, marginBottom: 16,
            flexDirection: "row", gap: 10, alignItems: "flex-start",
          }}>
            <MapPin color={COLORS.teal} size={18} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 14 }}>Pickup location</Text>
              <Text style={{ color: COLORS.inkSoft, fontSize: 13, marginTop: 2 }}>{listing.pickupAddress}</Text>
            </View>
          </View>
        ) : null}

        {/* Status-specific info */}
        {isNoShow ? (
          <View style={{
            backgroundColor: "#FFEBEE", borderRadius: 14, padding: 16,
            borderWidth: 1, borderColor: "#EF9A9A",
            flexDirection: "row", gap: 10, alignItems: "flex-start",
          }}>
            <AlertTriangle color="#C62828" size={20} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#B71C1C", fontWeight: "800", fontSize: 14, marginBottom: 4 }}>
                No-show reported
              </Text>
              <Text style={{ color: "#C62828", fontSize: 13, lineHeight: 19 }}>
                5% penalty credited to your account. The buyer has been refunded 90% of their payment.
              </Text>
            </View>
          </View>
        ) : isNoShowPending ? (
          <View style={{
            backgroundColor: "#FFFBEB", borderRadius: 14, padding: 16,
            borderWidth: 1, borderColor: "#FDE68A",
            flexDirection: "row", gap: 10, alignItems: "flex-start",
          }}>
            <Clock color="#D97706" size={20} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#92400E", fontWeight: "800", fontSize: 14, marginBottom: 4 }}>
                24-hour dispute window is open
              </Text>
              <Text style={{ color: "#92400E", fontSize: 13, lineHeight: 19 }}>
                {"\u23F3"} If the buyer doesn't dispute, the 10% penalty will be automatically applied.
              </Text>
            </View>
          </View>
        ) : !isPaid ? (
          <View style={{
            backgroundColor: "#FFF8E1", borderRadius: 14, padding: 14,
            flexDirection: "row", gap: 10, borderWidth: 1, borderColor: "#FFE082",
          }}>
            <Clock color="#F59E0B" size={18} />
            <Text style={{ color: "#92400E", fontSize: 13, flex: 1, lineHeight: 19 }}>
              Waiting for buyer to complete payment. You'll be notified as soon as funds are in escrow.
            </Text>
          </View>
        ) : (
          <View style={{
            backgroundColor: COLORS.tealLight, borderRadius: 14, padding: 14,
            flexDirection: "row", gap: 10, borderWidth: 1, borderColor: COLORS.teal + "40",
          }}>
            <ShieldCheck color={COLORS.tealDark} size={18} />
            <Text style={{ color: COLORS.tealDark, fontSize: 13, flex: 1, lineHeight: 19, fontWeight: "600" }}>
              {formatMoney(payout)} is held securely in escrow. It releases to your wallet the moment both you and the buyer confirm pickup.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Footer CTA — only shown when paid (not no_show) */}
      {isPaid ? (
        <View style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: COLORS.line,
          padding: 16, paddingBottom: Math.max(insets.bottom, 20),
        }}>
          <Pressable
            testID="go-to-pickup-button"
            onPress={() => router.push(`/pickup/${id}` as any)}
          >
            <LinearGradient
              colors={[COLORS.teal, COLORS.tealDark]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={{
                height: 56, borderRadius: 28,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              <ShieldCheck color="#fff" size={20} />
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
                Confirm Pickup & Release Funds
              </Text>
            </LinearGradient>
          </Pressable>

          <Pressable onPress={() => setShowNoShowModal(true)} testID="report-no-show-button">
            <Text style={{ color: COLORS.muted, fontSize: 13, textAlign: "center", marginTop: 12 }}>
              Buyer didn't show up? Report no-show
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* No-Show Confirmation Modal */}
      <Modal
        visible={showNoShowModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowNoShowModal(false)}
        testID="no-show-modal"
      >
        <View style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.55)",
          justifyContent: "flex-end",
        }}>
          <View style={{
            backgroundColor: "#fff",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 24,
            paddingBottom: Math.max(insets.bottom + 8, 32),
          }}>
            {/* Drag handle */}
            <View style={{
              width: 40, height: 4, borderRadius: 2,
              backgroundColor: COLORS.line, alignSelf: "center", marginBottom: 20,
            }} />

            {/* Title */}
            <View style={{ alignItems: "center", marginBottom: 20 }}>
              <View style={{
                width: 56, height: 56, borderRadius: 28,
                backgroundColor: "#FFEBEE", alignItems: "center", justifyContent: "center",
                marginBottom: 12,
              }}>
                <AlertTriangle color="#C62828" size={26} />
              </View>
              <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.ink, marginBottom: 4 }}>
                Report No-Show
              </Text>
              <Text style={{ fontSize: 14, color: COLORS.muted, textAlign: "center" }}>
                The buyer didn't show up for pickup
              </Text>
            </View>

            {/* Breakdown card */}
            <View style={{
              backgroundColor: COLORS.bg, borderRadius: 14,
              borderWidth: 1, borderColor: COLORS.line,
              padding: 14, marginBottom: 24, gap: 10,
            }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13 }}>Total held in escrow</Text>
                <Text style={{ color: COLORS.ink, fontWeight: "700", fontSize: 13 }}>{formatMoney(winningBid)}</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: COLORS.muted, fontSize: 13 }}>Buyer penalty (10%)</Text>
                <Text style={{ color: COLORS.muted, fontSize: 13 }}>
                  {formatMoney(Math.round(winningBid * 0.10 * 100) / 100)}
                </Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13 }}>Your share (5%)</Text>
                <Text style={{ color: COLORS.green, fontWeight: "700", fontSize: 13 }}>
                  +{formatMoney(Math.round(winningBid * 0.05 * 100) / 100)}
                </Text>
              </View>
              <View style={{
                borderTopWidth: 1, borderTopColor: COLORS.line,
                paddingTop: 10, flexDirection: "row", justifyContent: "space-between",
              }}>
                <Text style={{ color: COLORS.muted, fontSize: 13 }}>Refunded to buyer (90%)</Text>
                <Text style={{ color: COLORS.muted, fontSize: 13 }}>
                  {formatMoney(Math.round(winningBid * 0.90 * 100) / 100)}
                </Text>
              </View>
            </View>

            {/* Buttons */}
            <View style={{ gap: 10 }}>
              <Pressable
                testID="confirm-no-show-button"
                onPress={() => noShowMutation.mutate()}
                disabled={noShowMutation.isPending}
              >
                <LinearGradient
                  colors={["#FF6D00", "#C62828"]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={{
                    height: 52, borderRadius: 26,
                    alignItems: "center", justifyContent: "center",
                  }}
                >
                  {noShowMutation.isPending ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={{ color: "#fff", fontSize: 16, fontWeight: "800" }}>
                      Confirm No-Show
                    </Text>
                  )}
                </LinearGradient>
              </Pressable>

              <Pressable
                testID="cancel-no-show-button"
                onPress={() => setShowNoShowModal(false)}
                disabled={noShowMutation.isPending}
                style={{
                  height: 52, borderRadius: 26,
                  borderWidth: 1.5, borderColor: COLORS.line,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Text style={{ color: COLORS.inkSoft, fontSize: 16, fontWeight: "600" }}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
