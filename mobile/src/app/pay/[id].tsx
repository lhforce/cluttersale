import React, { useState, useRef } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  CreditCard,
  Lock,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react-native";
import { WebView } from "react-native-webview";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";
import { formatMoney } from "@/lib/format";

export default function PaySheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const listings = useClutterStore((s) => s.listings);
  const markWinnerPaid = useClutterStore((s) => s.markWinnerPaid);
  const [processing, setProcessing] = useState<boolean>(false);
  const [done, setDone] = useState<boolean>(false);
  const [method, setMethod] = useState<"card" | "apple">("card");
  const [showWebView, setShowWebView] = useState<boolean>(false);
  const [initiating, setInitiating] = useState<boolean>(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const webViewRef = useRef(null);

  const listing = listings.find((l) => l.id === id);
  if (!listing) return null;

  const subtotal = listing.currentBid;
  const fee = Math.round(subtotal * 0.1 * 100) / 100;
  const total = subtotal + fee;

  const pay = async () => {
    Haptics.selectionAsync();
    setInitiating(true);
    try {
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      const res = await fetch(`${baseUrl}/api/listings/${id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err?.error?.message ?? "Failed to initiate payment");
      }
      const json = await res.json();
      const { clientSecret, publishableKey, amount: amt, title: t } = json.data;
      const url = `${baseUrl}/api/stripe/checkout?clientSecret=${encodeURIComponent(clientSecret)}&publishableKey=${encodeURIComponent(publishableKey)}&amount=${encodeURIComponent(amt)}&title=${encodeURIComponent(t ?? listing.title)}`;
      setCheckoutUrl(url);
      setShowWebView(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Payment failed";
      console.error("Pay error:", message);
    } finally {
      setInitiating(false);
    }
  };

  const handlePaymentSuccess = async () => {
    setShowWebView(false);
    setProcessing(true);
    try {
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      await fetch(`${baseUrl}/api/listings/${id}/pay/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      markWinnerPaid(listing.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(true);
    } catch (err) {
      console.error("Confirm error:", err);
    } finally {
      setProcessing(false);
    }
  };

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flex: 1, padding: 28 }}>
            {/* Success animation area */}
            <View style={{ alignItems: "center", paddingTop: 32, marginBottom: 32 }}>
              <View style={{
                width: 100, height: 100, borderRadius: 50,
                backgroundColor: "#E8F5E9", alignItems: "center", justifyContent: "center", marginBottom: 16,
              }}>
                <Text style={{ fontSize: 52 }}>{"\u2705"}</Text>
              </View>
              <Text style={{ fontSize: 24, fontWeight: "800", color: COLORS.ink, textAlign: "center" }}>
                Payment authorized!
              </Text>
              <Text style={{ color: COLORS.muted, marginTop: 8, fontSize: 15, textAlign: "center", lineHeight: 22 }}>
                {formatMoney(total)} is held securely in escrow.{"\n"}You won't be charged until pickup is confirmed.
              </Text>
            </View>

            {/* Escrow badge */}
            <View style={{
              backgroundColor: COLORS.tealLight, borderRadius: 14, padding: 14,
              flexDirection: "row", gap: 10, marginBottom: 28,
              borderWidth: 1, borderColor: COLORS.teal + "40",
            }}>
              <ShieldCheck color={COLORS.tealDark} size={18} />
              <Text style={{ color: COLORS.tealDark, fontSize: 13, flex: 1, lineHeight: 19, fontWeight: "600" }}>
                Funds release only when both you and the seller confirm the item has been handed over.
              </Text>
            </View>

            {/* Next steps */}
            <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 15, marginBottom: 14 }}>
              What happens next
            </Text>
            {[
              { num: "1", title: "Contact the seller", sub: "Use chat to agree on a pickup time and location." },
              { num: "2", title: "Meet & inspect", sub: "Check the item matches the photos and description." },
              { num: "3", title: "Both confirm pickup", sub: "Tap confirm \u2014 funds release instantly to the seller." },
            ].map((step) => (
              <View key={step.num} style={{ flexDirection: "row", gap: 12, marginBottom: 16, alignItems: "flex-start" }}>
                <View style={{
                  width: 32, height: 32, borderRadius: 16,
                  backgroundColor: COLORS.tealLight, alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={{ color: COLORS.tealDark, fontWeight: "800", fontSize: 15 }}>{step.num}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 14 }}>{step.title}</Text>
                  <Text style={{ color: COLORS.muted, fontSize: 13, marginTop: 2 }}>{step.sub}</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Footer CTA */}
          <View style={{ padding: 20, paddingBottom: 28 }}>
            <Pressable
              testID="go-to-pickup-button"
              onPress={() => {
                router.back(); // dismiss pay sheet
                router.push(`/pickup/${id}` as any);
              }}
            >
              <LinearGradient
                colors={[COLORS.teal, COLORS.tealDark]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{
                  height: 56, borderRadius: 28,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>Arrange Pickup {"\u2192"}</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => router.back()} style={{ marginTop: 14, alignItems: "center" }}>
              <Text style={{ color: COLORS.muted, fontSize: 14 }}>Back to listing</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (showWebView) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <SafeAreaView edges={["top"]} style={{ backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: COLORS.line }}>
          <View style={{ flexDirection: "row", alignItems: "center", padding: 12, gap: 12 }}>
            <Pressable onPress={() => setShowWebView(false)} style={{ padding: 8 }}>
              <Text style={{ color: COLORS.teal, fontSize: 16, fontWeight: "600" }}>← Back</Text>
            </Pressable>
            <Text style={{ flex: 1, fontWeight: "700", color: COLORS.ink, fontSize: 16 }}>Secure Payment</Text>
            <Lock color={COLORS.green} size={18} />
          </View>
        </SafeAreaView>
        <WebView
          ref={webViewRef}
          testID="stripe-webview"
          source={{ uri: checkoutUrl! }}
          style={{ flex: 1 }}
          onMessage={(event) => {
            try {
              const data = JSON.parse(event.nativeEvent.data);
              if (data.success) {
                handlePaymentSuccess();
              }
            } catch {}
          }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <Lock color={COLORS.green} size={18} />
          <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.ink }}>
            Secure checkout
          </Text>
        </View>
        <Text style={{ color: COLORS.muted, marginBottom: 24 }}>
          {listing.title}
        </Text>

        {/* Order summary */}
        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 16,
            padding: 16,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: COLORS.line,
          }}
        >
          <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 15, marginBottom: 12 }}>
            Order summary
          </Text>
          <Row label="Winning bid" value={formatMoney(subtotal)} />
          <Row label="Platform fee (10%)" value={formatMoney(fee)} sub />
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: COLORS.line,
              marginTop: 10,
              paddingTop: 10,
              flexDirection: "row",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 16 }}>Total</Text>
            <Text style={{ fontWeight: "800", color: COLORS.teal, fontSize: 16 }}>
              {formatMoney(total)}
            </Text>
          </View>
        </View>

        {/* Payment method selector */}
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 15, marginBottom: 10 }}>
            Payment method
          </Text>
          <View style={{ gap: 8 }}>
            {(["card", "apple"] as const).map((m) => {
              const active = method === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMethod(m)}
                  style={{
                    backgroundColor: "#fff",
                    borderRadius: 14,
                    borderWidth: 2,
                    borderColor: active ? COLORS.teal : COLORS.line,
                    padding: 14,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      backgroundColor: active ? COLORS.tealLight : COLORS.bg,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 22 }}>
                      {m === "apple" ? "" : "💳"}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", color: COLORS.ink }}>
                      {m === "apple" ? "Apple Pay" : "Credit / Debit card"}
                    </Text>
                    <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                      {m === "apple"
                        ? "Quick and easy"
                        : "Visa, Mastercard, Amex"}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      borderWidth: 2,
                      borderColor: active ? COLORS.teal : COLORS.line,
                      backgroundColor: active ? COLORS.teal : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {active ? (
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: "#fff",
                        }}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Escrow info */}
        <View
          style={{
            backgroundColor: COLORS.tealLight,
            borderRadius: 14,
            padding: 14,
            flexDirection: "row",
            gap: 10,
          }}
        >
          <ShieldCheck color={COLORS.tealDark} size={20} />
          <Text style={{ color: COLORS.tealDark, fontSize: 13, flex: 1, lineHeight: 19 }}>
            Your payment is held in escrow. Seller receives{" "}
            <Text style={{ fontWeight: "800" }}>{formatMoney(subtotal - fee)}</Text> only
            after both of you confirm the pickup.
          </Text>
        </View>
      </ScrollView>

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
        <Pressable testID="confirm-payment" onPress={pay} disabled={processing || initiating}>
          <LinearGradient
            colors={[COLORS.orange, "#E55A00"]}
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
            <CreditCard color="#fff" size={20} />
            <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
              {initiating ? "Setting up payment…" : processing ? "Confirming…" : `Pay ${formatMoney(total)}`}
            </Text>
          </LinearGradient>
        </Pressable>
        <Text
          style={{
            textAlign: "center",
            color: COLORS.muted,
            fontSize: 11,
            marginTop: 8,
          }}
        >
          Secured by Stripe · Powered by clutter.sale
        </Text>
      </View>
    </View>
  );
}

function Row({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 8,
      }}
    >
      <Text style={{ color: sub ? COLORS.muted : COLORS.inkSoft, fontSize: 14 }}>
        {label}
      </Text>
      <Text style={{ color: sub ? COLORS.muted : COLORS.ink, fontWeight: "600", fontSize: 14 }}>
        {value}
      </Text>
    </View>
  );
}
