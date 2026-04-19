import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Gavel, ShieldCheck, Plus, Minus } from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { formatMoney } from "@/lib/format";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import { transformListing } from "@/lib/utils/transform";
import type { BackendListing } from "@/lib/utils/transform";

const BUMPS = [2, 5, 10, 20];

export default function BidSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: listingData } = useQuery({
    queryKey: ["listing", id],
    queryFn: () => api.get<{ listing: BackendListing }>(`/api/listings/${id}`),
    staleTime: 10000,
  });

  const listing = listingData ? transformListing(listingData.listing) : null;
  const minNext = listing ? listing.currentBid + 1 : 1;
  const [amount, setAmount] = useState(minNext);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { mutate: placeBid, isPending } = useMutation({
    mutationFn: (bidAmount: number) =>
      api.post(`/api/listings/${id}/bids`, { amount: bidAmount }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listing", id] });
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["my-bids"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSubmitted(true);
      setTimeout(() => router.back(), 1400);
    },
    onError: (e: any) => {
      setErrorMsg(e?.message ?? "Failed to place bid. Please try again.");
    },
  });

  if (!listing) return null;

  const valid = amount >= minNext;

  const adjust = (delta: number) => {
    Haptics.selectionAsync();
    setAmount((a) => Math.max(minNext, a + delta));
  };

  const submitBid = () => {
    if (!valid || isPending) return;
    setErrorMsg(null);
    placeBid(amount);
  };

  if (submitted) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg }}>
        <Text style={{ fontSize: 60 }}>🎉</Text>
        <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.teal, marginTop: 8 }}>
          Bid placed!
        </Text>
        <Text style={{ color: COLORS.muted, marginTop: 6 }}>
          You're leading at {formatMoney(amount)}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      {/* Scrollable content */}
      <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 24 }}>
        <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.ink, marginBottom: 4 }}>
          Place a bid
        </Text>
        <Text numberOfLines={1} style={{ color: COLORS.muted, fontSize: 14, marginBottom: 24 }}>
          {listing.title}
        </Text>

        {/* Amount display with +/- controls */}
        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 20,
            padding: 20,
            borderWidth: 2,
            borderColor: COLORS.teal,
            marginBottom: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Pressable
            testID="bid-decrement"
            onPress={() => adjust(-1)}
            disabled={amount <= minNext}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: amount <= minNext ? COLORS.line : COLORS.tealLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Minus color={amount <= minNext ? COLORS.muted : COLORS.tealDark} size={20} strokeWidth={2.5} />
          </Pressable>

          <Text style={{ fontSize: 42, fontWeight: "800", color: COLORS.teal }}>
            {formatMoney(amount)}
          </Text>

          <Pressable
            testID="bid-increment"
            onPress={() => adjust(1)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: COLORS.tealLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Plus color={COLORS.tealDark} size={20} strokeWidth={2.5} />
          </Pressable>
        </View>

        <Text style={{ color: COLORS.muted, fontSize: 13, marginBottom: 12, textAlign: "center" }}>
          Min bid: {formatMoney(minNext)} · Current: {formatMoney(listing.currentBid)}
        </Text>

        {/* Quick bump buttons */}
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 10, marginBottom: 28 }}>
          {BUMPS.map((b) => (
            <Pressable
              key={b}
              testID={`bump-${b}`}
              onPress={() => {
                Haptics.selectionAsync();
                setAmount(listing.currentBid + b);
              }}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 999,
                backgroundColor: COLORS.tealLight,
              }}
            >
              <Text style={{ color: COLORS.tealDark, fontWeight: "700", fontSize: 14 }}>
                +{formatMoney(b)}
              </Text>
            </Pressable>
          ))}
        </View>

        {errorMsg ? (
          <Text style={{ color: "#ef4444", fontSize: 13, fontWeight: "600", marginBottom: 12, textAlign: "center" }}>
            {errorMsg}
          </Text>
        ) : null}

        <View
          style={{
            backgroundColor: COLORS.tealLight,
            borderRadius: 14,
            padding: 14,
            flexDirection: "row",
            gap: 10,
          }}
        >
          <ShieldCheck color={COLORS.tealDark} size={18} />
          <Text style={{ color: COLORS.tealDark, fontSize: 13, flex: 1, lineHeight: 19 }}>
            Bids are binding. If you win, you must pay or lose your standing.
          </Text>
        </View>
      </View>

      {/* Button pinned above Android nav bar via SafeAreaView */}
      <SafeAreaView edges={["bottom"]} style={{ backgroundColor: COLORS.bg }}>
        <View style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12 }}>
          <Pressable
            testID="confirm-bid-button"
            onPress={submitBid}
            disabled={!valid || isPending}
            style={{ opacity: valid && !isPending ? 1 : 0.5 }}
          >
            <LinearGradient
              colors={[COLORS.teal, COLORS.tealDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                height: 56,
                borderRadius: 28,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <Gavel color="#fff" size={20} />
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
                {isPending ? "Placing bid…" : valid ? `Bid ${formatMoney(amount)}` : "Enter a valid amount"}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
