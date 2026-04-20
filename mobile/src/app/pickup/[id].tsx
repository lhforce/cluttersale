import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { ShieldCheck, CheckCircle2, MapPin, Clock, ArrowLeft, Star } from "lucide-react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth/auth-client";
import { api } from "@/lib/api/api";
import { transformListing } from "@/lib/utils/transform";
import type { BackendListing } from "@/lib/utils/transform";
import { COLORS } from "@/lib/theme";
import { formatMoney } from "@/lib/format";

export default function PickupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();
  const [myConfirmed, setMyConfirmed] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["listing", id],
    queryFn: () => api.get<{ listing: BackendListing }>(`/api/listings/${id}`),
    refetchInterval: (data) => {
      const l = data ? transformListing((data as any).listing) : null;
      return (myConfirmed || l?.status === "no_show_pending") ? 5000 : false;
    },
  });

  const listing = data ? transformListing(data.listing) : null;

  const confirmMutation = useMutation({
    mutationFn: () => api.post(`/api/listings/${id}/confirm`, {}),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMyConfirmed(true);
      queryClient.invalidateQueries({ queryKey: ["listing", id] });
      queryClient.invalidateQueries({ queryKey: ["my-listings"] });
      queryClient.invalidateQueries({ queryKey: ["my-bids"] });
    },
  });

  const disputeMutation = useMutation({
    mutationFn: async () => {
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      const r = await fetch(`${baseUrl}/api/listings/${id}/dispute-no-show`, {
        method: "POST",
        credentials: "include",
        headers: { Cookie: authClient.getCookie() },
      });
      const json = await r.json() as { data?: { message: string } };
      if (!json.data) throw new Error("Failed to dispute");
      return json.data;
    },
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["listing", id] });
    },
  });

  if (isLoading || !listing) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={COLORS.teal} testID="pickup-loading" />
      </View>
    );
  }

  const userId = session?.user?.id ?? "";
  const isBuyer = listing.bids[0]?.bidderId === userId;
  const isSeller = listing.sellerId === userId;
  const winningBid = listing.currentBid;
  const fee = Math.round(winningBid * 0.1 * 100) / 100;
  const payout = Math.round(winningBid * 0.9 * 100) / 100;
  const total = winningBid + fee;

  const alreadyConfirmed = isBuyer ? listing.buyerConfirmed : listing.sellerConfirmed;
  const otherConfirmed = isBuyer ? listing.sellerConfirmed : listing.buyerConfirmed;
  const isComplete = listing.status === "completed";

  // Counterparty info
  const counterparty = isBuyer
    ? { name: listing.sellerName, label: "Seller", color: COLORS.orange }
    : { name: listing.bids[0]?.bidderName ?? "Buyer", label: "Buyer", color: COLORS.teal };

  const isNoShowPending = listing.status === "no_show_pending";

  if (isNoShowPending) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        {/* Header — red for buyer, amber for seller */}
        <LinearGradient
          colors={isBuyer ? ["#EF4444", "#B91C1C"] : ["#F59E0B", "#D97706"]}
          style={{ paddingBottom: 20, paddingTop: insets.top + 8 }}
        >
          <View style={{ paddingHorizontal: 20 }}>
            <Pressable onPress={() => router.back()} style={{ marginBottom: 12 }}>
              <ArrowLeft color="rgba(255,255,255,0.7)" size={22} />
            </Pressable>
            <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, fontWeight: "700", letterSpacing: 1.5, marginBottom: 2 }}>
              {isBuyer ? "NO-SHOW REPORTED" : "AWAITING RESPONSE"}
            </Text>
            <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>
              {isBuyer ? "Seller says you didn't show" : "Waiting for buyer response"}
            </Text>
          </View>
        </LinearGradient>

        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
          {/* Item card */}
          <View style={{ backgroundColor: "#fff", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.line, marginBottom: 16 }}>
            <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 16, marginBottom: 8 }}>{listing.title}</Text>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: COLORS.inkSoft }}>Escrowed amount</Text>
              <Text style={{ fontWeight: "800", color: COLORS.teal }}>{formatMoney(winningBid)}</Text>
            </View>
          </View>

          {isBuyer ? (
            <>
              {/* What happens explanation */}
              <View style={{ backgroundColor: "#FEF2F2", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "#FECACA", marginBottom: 16 }}>
                <Text style={{ fontWeight: "800", color: "#991B1B", fontSize: 15, marginBottom: 8 }}>If you don't dispute:</Text>
                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: "#991B1B", fontSize: 14 }}>Penalty (10%)</Text>
                    <Text style={{ fontWeight: "700", color: "#EF4444" }}>{formatMoney(Math.round(winningBid * 0.10 * 100) / 100)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: "#991B1B", fontSize: 14 }}>Refunded to your card (90%)</Text>
                    <Text style={{ fontWeight: "700", color: "#16A34A" }}>{formatMoney(Math.round(winningBid * 0.90 * 100) / 100)}</Text>
                  </View>
                </View>
              </View>
              <View style={{ backgroundColor: "#FFFBEB", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#FDE68A" }}>
                <Text style={{ color: "#92400E", fontSize: 13, lineHeight: 19 }}>
                  If you showed up but the seller is lying, tap "I Was There" below. An admin will review the dispute and you won't be penalized if you were present.
                </Text>
              </View>
            </>
          ) : (
            <View style={{ backgroundColor: "#FFFBEB", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#FDE68A" }}>
              <Text style={{ color: "#92400E", fontSize: 13, lineHeight: 19 }}>
                The buyer has 24 hours to dispute your no-show report. If they don't respond, the 10% penalty will be automatically applied and credited to your account.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Footer — buyer gets dispute button, seller gets nothing */}
        {isBuyer ? (
          <View style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: COLORS.line,
            padding: 16, paddingBottom: Math.max(insets.bottom, 20), gap: 10,
          }}>
            <Pressable
              testID="dispute-no-show-button"
              onPress={() => disputeMutation.mutate()}
              disabled={disputeMutation.isPending}
            >
              <LinearGradient
                colors={["#EF4444", "#B91C1C"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{ height: 56, borderRadius: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
              >
                {disputeMutation.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>I Was There — Dispute This</Text>
                )}
              </LinearGradient>
            </Pressable>
            <Text style={{ color: COLORS.muted, fontSize: 12, textAlign: "center" }}>
              An admin will review and resolve within 24 hours
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  if (isComplete) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flex: 1, padding: 28, alignItems: "center", justifyContent: "center" }}>
            {/* Success circle */}
            <View style={{
              width: 120, height: 120, borderRadius: 60,
              backgroundColor: "#E8F5E9", alignItems: "center", justifyContent: "center", marginBottom: 20,
            }}>
              <CheckCircle2 color={COLORS.green} size={64} />
            </View>

            <Text style={{ fontSize: 28, fontWeight: "800", color: COLORS.ink, textAlign: "center" }}>
              Deal complete! {"\uD83C\uDF89"}
            </Text>

            {isSeller ? (
              <>
                <Text style={{ fontSize: 18, color: COLORS.teal, fontWeight: "700", marginTop: 10, textAlign: "center" }}>
                  {formatMoney(payout)} is on its way to your wallet
                </Text>
                <View style={{
                  backgroundColor: COLORS.tealLight, borderRadius: 14, padding: 16,
                  marginTop: 20, width: "100%",
                }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                    <Text style={{ color: COLORS.inkSoft, fontSize: 14 }}>Winning bid</Text>
                    <Text style={{ fontWeight: "700", color: COLORS.ink }}>{formatMoney(winningBid)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                    <Text style={{ color: COLORS.muted, fontSize: 13 }}>Platform fee (10%)</Text>
                    <Text style={{ color: COLORS.muted, fontSize: 13 }}>{"\u2212"}{formatMoney(fee)}</Text>
                  </View>
                  <View style={{
                    borderTopWidth: 1, borderTopColor: COLORS.line,
                    paddingTop: 8, marginTop: 2,
                    flexDirection: "row", justifyContent: "space-between",
                  }}>
                    <Text style={{ fontWeight: "800", color: COLORS.ink }}>Payout</Text>
                    <Text style={{ fontWeight: "800", color: COLORS.green, fontSize: 16 }}>{formatMoney(payout)}</Text>
                  </View>
                </View>
              </>
            ) : (
              <>
                <Text style={{ color: COLORS.inkSoft, marginTop: 8, fontSize: 15, textAlign: "center" }}>
                  Enjoy your new item!
                </Text>
                {/* Receipt */}
                <View style={{
                  backgroundColor: "#fff", borderRadius: 14, padding: 16,
                  marginTop: 20, width: "100%",
                  borderWidth: 1, borderColor: COLORS.line,
                }}>
                  <Text style={{ fontWeight: "800", color: COLORS.ink, marginBottom: 10, fontSize: 15 }}>
                    Receipt
                  </Text>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                    <Text style={{ color: COLORS.inkSoft }}>{listing.title}</Text>
                    <Text style={{ fontWeight: "700", color: COLORS.ink }}>{formatMoney(winningBid)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                    <Text style={{ color: COLORS.muted, fontSize: 13 }}>Platform fee</Text>
                    <Text style={{ color: COLORS.muted, fontSize: 13 }}>{formatMoney(fee)}</Text>
                  </View>
                  <View style={{
                    borderTopWidth: 1, borderTopColor: COLORS.line, paddingTop: 8, marginTop: 2,
                    flexDirection: "row", justifyContent: "space-between",
                  }}>
                    <Text style={{ fontWeight: "800", color: COLORS.ink }}>Total paid</Text>
                    <Text style={{ fontWeight: "800", color: COLORS.teal, fontSize: 16 }}>{formatMoney(total)}</Text>
                  </View>
                </View>
              </>
            )}

            <Pressable
              testID="rate-counterparty-button"
              onPress={() => router.push(`/rate/${id}?toName=${encodeURIComponent(counterparty.name ?? "")}&role=${isBuyer ? "buyer" : "seller"}` as any)}
              style={{
                marginTop: 16,
                backgroundColor: "#FFF8E1",
                borderRadius: 14,
                padding: 14,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                borderWidth: 1,
                borderColor: "#FDE68A",
              }}
            >
              <Star color={COLORS.orange} size={18} fill={COLORS.orange} />
              <Text style={{ color: COLORS.orange, fontWeight: "700", fontSize: 15 }}>
                Rate {counterparty.name ?? "counterparty"}
              </Text>
            </Pressable>

            <Pressable
              testID="done-button"
              onPress={() => router.replace("/(tabs)" as any)}
              style={{ marginTop: 28, width: "100%" }}
            >
              <LinearGradient
                colors={[COLORS.teal, COLORS.tealDark]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{
                  height: 52, borderRadius: 26,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16 }}>Back to browsing</Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      {/* Header */}
      <LinearGradient colors={[COLORS.teal, COLORS.tealDark]} style={{ paddingBottom: 20, paddingTop: insets.top + 8 }}>
        <View style={{ paddingHorizontal: 20 }}>
          <Pressable onPress={() => router.back()} style={{ marginBottom: 12 }} testID="pickup-back-button">
            <ArrowLeft color="rgba(255,255,255,0.7)" size={22} />
          </Pressable>
          <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, fontWeight: "700", letterSpacing: 1.5, marginBottom: 2 }}>
            PICKUP CONFIRMATION
          </Text>
          <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>
            Both confirm to release funds
          </Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        {/* Listing summary */}
        <View style={{
          backgroundColor: "#fff", borderRadius: 16, padding: 16,
          borderWidth: 1, borderColor: COLORS.line, marginBottom: 16,
        }}>
          <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 16, marginBottom: 10 }}>
            {listing.title}
          </Text>
          {listing.pickupAddress ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 }}>
              <MapPin color={COLORS.muted} size={14} />
              <Text style={{ color: COLORS.muted, fontSize: 13, flex: 1 }}>{listing.pickupAddress}</Text>
            </View>
          ) : null}
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: COLORS.inkSoft }}>Amount in escrow</Text>
            <Text style={{ fontWeight: "800", color: COLORS.teal, fontSize: 16 }}>{formatMoney(total)}</Text>
          </View>
          {isSeller ? (
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
              <Text style={{ color: COLORS.inkSoft, fontSize: 13 }}>Your payout (after fee)</Text>
              <Text style={{ fontWeight: "700", color: COLORS.green }}>{formatMoney(payout)}</Text>
            </View>
          ) : null}
        </View>

        {/* Counterparty card */}
        <View style={{
          backgroundColor: "#fff", borderRadius: 16, padding: 16,
          borderWidth: 1, borderColor: COLORS.line, marginBottom: 16,
        }}>
          <Text style={{ fontWeight: "700", color: COLORS.inkSoft, fontSize: 12, letterSpacing: 1, marginBottom: 10 }}>
            {counterparty.label.toUpperCase()}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: counterparty.color + "20",
              alignItems: "center", justifyContent: "center",
            }}>
              <Text style={{ color: counterparty.color, fontWeight: "800", fontSize: 18 }}>
                {(counterparty.name ?? "?")[0].toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 15 }}>{counterparty.name}</Text>
              <Text style={{ color: otherConfirmed ? COLORS.green : COLORS.muted, fontSize: 12, marginTop: 2, fontWeight: otherConfirmed ? "700" : "400" }}>
                {otherConfirmed ? "\u2713 Confirmed pickup" : "Waiting to confirm\u2026"}
              </Text>
            </View>
          </View>
        </View>

        {/* Steps */}
        <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 15, marginBottom: 12 }}>How it works</Text>
        {[
          { icon: "\uD83D\uDCCD", title: "Meet at the agreed spot", sub: listing.pickupAddress ?? "Coordinate via chat" },
          { icon: "\uD83D\uDD0D", title: "Inspect the item", sub: "Make sure it matches photos & description." },
          { icon: "\u2705", title: "Both tap confirm", sub: "Funds release to seller instantly." },
        ].map((step, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", marginBottom: 14 }}>
            <View style={{
              width: 40, height: 40, borderRadius: 20,
              backgroundColor: COLORS.tealLight, alignItems: "center", justifyContent: "center",
            }}>
              <Text style={{ fontSize: 20 }}>{step.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: COLORS.ink }}>{step.title}</Text>
              <Text style={{ color: COLORS.muted, fontSize: 13 }}>{step.sub}</Text>
            </View>
          </View>
        ))}

        <View style={{
          backgroundColor: "#FFF3E0", borderRadius: 14, padding: 14,
          flexDirection: "row", gap: 10, marginTop: 6,
        }}>
          <Clock color={COLORS.orange} size={18} />
          <Text style={{ color: COLORS.orange, fontSize: 13, flex: 1, lineHeight: 19, fontWeight: "600" }}>
            If the buyer no-shows, contact support within 48 hours for a full refund.
          </Text>
        </View>
      </ScrollView>

      {/* Confirm footer */}
      <View style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: COLORS.line,
        padding: 16, paddingBottom: Math.max(insets.bottom, 20),
      }}>
        {alreadyConfirmed || myConfirmed ? (
          <View style={{
            backgroundColor: COLORS.tealLight, borderRadius: 14, padding: 16,
            flexDirection: "row", gap: 10, alignItems: "center",
          }}>
            <CheckCircle2 color={COLORS.tealDark} size={22} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.tealDark, fontWeight: "700" }}>Your confirmation received!</Text>
              <Text style={{ color: COLORS.tealDark, fontSize: 12, marginTop: 2 }}>
                Waiting for {counterparty.label.toLowerCase()} to confirm{"\u2026"}
              </Text>
            </View>
            <ActivityIndicator color={COLORS.teal} size="small" />
          </View>
        ) : (
          <Pressable
            testID="confirm-pickup-button"
            onPress={() => confirmMutation.mutate()}
            disabled={confirmMutation.isPending}
          >
            <LinearGradient
              colors={[COLORS.green, "#1B5E20"]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={{
                height: 56, borderRadius: 28,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              {confirmMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <ShieldCheck color="#fff" size={20} />
                  <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
                    {isBuyer ? "I'm here \u2014 item matches" : "Buyer took the item"}
                  </Text>
                </>
              )}
            </LinearGradient>
          </Pressable>
        )}
      </View>
    </View>
  );
}
