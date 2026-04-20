import React from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ShieldCheck, Clock, MapPin, Package } from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { formatMoney } from "@/lib/format";
import { api } from "@/lib/api/api";
import { transformListing } from "@/lib/utils/transform";
import type { BackendListing } from "@/lib/utils/transform";

export default function SoldScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data, isLoading } = useQuery({
    queryKey: ["listing", id],
    queryFn: () => api.get<{ listing: BackendListing }>(`/api/listings/${id}`),
    refetchInterval: 10000, // poll while waiting for buyer to pay
  });

  const listing = data ? transformListing(data.listing) : null;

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
  const isPaid = listing.status === "paid" || listing.status === "completed";

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      {/* Header */}
      <LinearGradient
        colors={isPaid ? [COLORS.teal, COLORS.tealDark] : ["#1A2332", "#0D1F2D"]}
        style={{ paddingBottom: 24, paddingTop: insets.top + 8 }}
      >
        <View style={{ paddingHorizontal: 20 }}>
          <Pressable onPress={() => router.back()} testID="sold-back-button" style={{ marginBottom: 16 }}>
            <ArrowLeft color="rgba(255,255,255,0.7)" size={22} />
          </Pressable>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: "rgba(255,255,255,0.6)", letterSpacing: 1.5 }}>
              {isPaid ? "PAYMENT RECEIVED" : "ITEM SOLD"}
            </Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: "#fff" }}>
            {isPaid ? "Funds in escrow! \uD83D\uDD12" : "Your item sold! \uD83C\uDF89"}
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, marginTop: 4 }}>
            {isPaid
              ? "Arrange pickup \u2014 funds release when both confirm"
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
        {!isPaid ? (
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

      {/* Footer CTA */}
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
        </View>
      ) : null}
    </View>
  );
}
