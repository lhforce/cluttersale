import React, { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { ShieldCheck, CheckCircle2, MapPin, Clock } from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";
import { formatMoney } from "@/lib/format";

export default function PickupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const listings = useClutterStore((s) => s.listings);
  const me = useClutterStore((s) => s.user);
  const confirmBuyer = useClutterStore((s) => s.confirmBuyer);
  const confirmSeller = useClutterStore((s) => s.confirmSeller);

  const listing = listings.find((l) => l.id === id);
  const [confirmed, setConfirmed] = useState(false);

  if (!listing) return null;

  const isBuyer = listing.bids[0]?.bidderId === me.id;
  const isSeller = listing.sellerId === me.id;
  const payout = Math.round(listing.currentBid * 0.9 * 100) / 100;

  const handleConfirm = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (isBuyer) confirmBuyer(listing.id);
    if (isSeller) confirmSeller(listing.id);
    setConfirmed(true);
  };

  const updatedListing = listings.find((l) => l.id === id);
  const isComplete = updatedListing?.status === "completed";

  if (isComplete) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
            <View
              style={{
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: "#E8F5E9",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
              }}
            >
              <CheckCircle2 color={COLORS.green} size={64} />
            </View>
            <Text style={{ fontSize: 28, fontWeight: "800", color: COLORS.ink, textAlign: "center" }}>
              Deal complete!
            </Text>
            {isSeller ? (
              <Text
                style={{ fontSize: 17, color: COLORS.teal, fontWeight: "700", marginTop: 8 }}
              >
                {formatMoney(payout)} is on its way to your wallet.
              </Text>
            ) : (
              <Text style={{ color: COLORS.inkSoft, marginTop: 8, fontSize: 15 }}>
                Enjoy your new treasure!
              </Text>
            )}
            <Text
              style={{
                color: COLORS.muted,
                fontSize: 13,
                textAlign: "center",
                marginTop: 12,
                lineHeight: 19,
              }}
            >
              Don't forget to leave a rating — it helps the community!
            </Text>
            <Pressable
              testID="done-button"
              onPress={() => router.replace("/(tabs)")}
              style={{ marginTop: 30 }}
            >
              <LinearGradient
                colors={[COLORS.teal, COLORS.tealDark]}
                style={{
                  height: 52,
                  paddingHorizontal: 40,
                  borderRadius: 26,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16 }}>
                  Back to browsing
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <LinearGradient
        colors={[COLORS.teal, COLORS.tealDark]}
        style={{ paddingBottom: 20 }}
      >
        <SafeAreaView edges={["top"]}>
          <View className="px-5 pt-2 pb-2">
            <Text
              style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 }}
            >
              PICKUP CONFIRMATION
            </Text>
            <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800", marginTop: 2 }}>
              Both tap "done" to release funds
            </Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        {/* Listing summary */}
        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: COLORS.line,
            marginBottom: 20,
          }}
        >
          <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 16 }}>
            {listing.title}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
            <MapPin color={COLORS.muted} size={14} />
            <Text style={{ color: COLORS.muted, fontSize: 13 }}>
              {listing.pickupAddress}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginTop: 14,
              paddingTop: 14,
              borderTopWidth: 1,
              borderTopColor: COLORS.line,
            }}
          >
            <Text style={{ color: COLORS.inkSoft }}>Amount paid</Text>
            <Text style={{ fontWeight: "800", color: COLORS.teal, fontSize: 16 }}>
              {formatMoney(listing.currentBid)}
            </Text>
          </View>
          {isSeller ? (
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
              <Text style={{ color: COLORS.inkSoft }}>Your payout (after 10%)</Text>
              <Text style={{ fontWeight: "800", color: COLORS.green, fontSize: 16 }}>
                {formatMoney(payout)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Steps */}
        <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 15, marginBottom: 12 }}>
          How it works
        </Text>
        {[
          {
            icon: "📍",
            title: "Meet at the agreed spot",
            sub: listing.pickupAddress,
          },
          {
            icon: "🔍",
            title: "Inspect the item",
            sub: "Make sure it matches the photos & description.",
          },
          {
            icon: "✅",
            title: "Both tap confirm",
            sub: "Seller taps + buyer taps → cash released instantly.",
          },
        ].map((step, i) => (
          <View
            key={i}
            style={{
              flexDirection: "row",
              gap: 12,
              alignItems: "flex-start",
              marginBottom: 14,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: COLORS.tealLight,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 20 }}>{step.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: COLORS.ink }}>{step.title}</Text>
              <Text style={{ color: COLORS.muted, fontSize: 13 }}>{step.sub}</Text>
            </View>
          </View>
        ))}

        <View
          style={{
            backgroundColor: "#FFF3E0",
            borderRadius: 14,
            padding: 14,
            flexDirection: "row",
            gap: 10,
            marginTop: 6,
          }}
        >
          <Clock color={COLORS.orange} size={18} />
          <Text style={{ color: COLORS.orange, fontSize: 13, flex: 1, lineHeight: 19, fontWeight: "600" }}>
            If buyer no-shows after the window, buyer gets a refund minus a 5% commitment fee that goes to you.
          </Text>
        </View>
      </ScrollView>

      {!confirmed ? (
        <View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: "#fff",
            borderTopWidth: 1,
            borderTopColor: COLORS.line,
            padding: 16,
            paddingBottom: 36,
          }}
        >
          <Pressable testID="confirm-pickup-button" onPress={handleConfirm}>
            <LinearGradient
              colors={[COLORS.green, "#1B5E20"]}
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
              <ShieldCheck color="#fff" size={20} />
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
                {isBuyer
                  ? "I'm here — item matches"
                  : "Buyer took the item"}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : (
        <View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: "#fff",
            borderTopWidth: 1,
            borderTopColor: COLORS.line,
            padding: 16,
            paddingBottom: 36,
          }}
        >
          <View
            style={{
              backgroundColor: COLORS.tealLight,
              borderRadius: 14,
              padding: 16,
              flexDirection: "row",
              gap: 10,
              alignItems: "center",
            }}
          >
            <CheckCircle2 color={COLORS.tealDark} size={22} />
            <Text style={{ color: COLORS.tealDark, fontWeight: "700", flex: 1 }}>
              Your confirmation received! Waiting for the other party…
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
