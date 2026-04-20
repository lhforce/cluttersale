import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Dimensions,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  ArrowLeft,
  Gavel,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  ChevronRight,
  CheckCircle2,
  CreditCard,
} from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { formatMoney, formatTimeLeft, timeAgo } from "@/lib/format";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import { authClient } from "@/lib/auth/auth-client";
import { transformListing } from "@/lib/utils/transform";
import type { BackendListing } from "@/lib/utils/transform";

const { width: W } = Dimensions.get("window");

const CONDITION_LABEL: Record<string, string> = {
  new: "Like new",
  good: "Good condition",
  used: "Used",
  fair: "Rough — as is",
};

const PICKUP_LABEL: Record<string, { label: string; color: string }> = {
  porch: { label: "Porch / Curb pickup", color: "#3A6FB3" },
  store: { label: "Store drop-off", color: COLORS.teal },
  publicSpot: { label: "Safe public spot", color: COLORS.orange },
};

export default function ListingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [photoIndex, setPhotoIndex] = useState(0);

  const { data: session } = authClient.useSession();

  const { data: listingData, isLoading } = useQuery({
    queryKey: ["listing", id],
    queryFn: () => api.get<{ listing: BackendListing }>(`/api/listings/${id}`),
    staleTime: 10000,
    refetchInterval: 15000,
  });

  const listing = listingData ? transformListing(listingData.listing) : null;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["listing", id] });
    queryClient.invalidateQueries({ queryKey: ["my-listings"] });
    queryClient.invalidateQueries({ queryKey: ["my-bids"] });
    queryClient.invalidateQueries({ queryKey: ["listings"] });
  };

  const { mutate: payListing } = useMutation({
    mutationFn: () => api.post(`/api/listings/${id}/pay`, {}),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      invalidateAll();
    },
  });

  const { mutate: confirmListing } = useMutation({
    mutationFn: () => api.post(`/api/listings/${id}/confirm`, {}),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      invalidateAll();
    },
  });

  if (isLoading || !listing) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg }}>
        {isLoading ? (
          <ActivityIndicator size="large" color={COLORS.teal} />
        ) : (
          <Text style={{ color: COLORS.muted }}>Listing not found.</Text>
        )}
      </View>
    );
  }

  const isMe = session?.user?.id === listing.sellerId;
  const isWinner =
    session?.user?.id === listing.winnerId ||
    (listing.bids[0]?.bidderId === session?.user?.id && listing.status === "ended");
  const myTopBid = listing.bids.find((b) => b.bidderId === session?.user?.id);
  const endingSoon = listing.endsAt - Date.now() < 2 * 60 * 60 * 1000;
  const pickupInfo = PICKUP_LABEL[listing.pickupType] ?? PICKUP_LABEL["porch"];

  const onBid = () => {
    Haptics.selectionAsync();
    router.push(`/bid/${listing.id}` as any);
  };

  const onPay = () => {
    Haptics.selectionAsync();
    payListing();
  };

  const onPickup = () => {
    confirmListing();
  };

  const onChat = () => {
    router.push(`/chat/${listing.id}` as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScrollView testID="listing-detail" showsVerticalScrollIndicator={false}>
        {/* Photo carousel */}
        <View style={{ position: "relative" }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => {
              const p = Math.round(e.nativeEvent.contentOffset.x / W);
              setPhotoIndex(p);
            }}
            scrollEventThrottle={16}
          >
            {listing.photos.map((uri, i) => (
              <Image
                key={i}
                source={{ uri }}
                style={{ width: W, height: 320, backgroundColor: COLORS.tealLight }}
                contentFit="cover"
              />
            ))}
          </ScrollView>

          {/* Gradient overlay */}
          <LinearGradient
            colors={["rgba(0,0,0,0.45)", "transparent"]}
            style={{ position: "absolute", top: 0, left: 0, right: 0, height: 100 }}
          />

          {/* Back button */}
          <SafeAreaView
            edges={["top"]}
            style={{ position: "absolute", top: 0, left: 0, right: 0 }}
          >
            <View className="flex-row items-center justify-between px-4 pt-2">
              <Pressable
                onPress={() => router.back()}
                testID="back-button"
                style={{
                  backgroundColor: "rgba(0,0,0,0.45)",
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowLeft color="#fff" size={22} />
              </Pressable>

              {listing.status === "live" ? (
                <View
                  style={{
                    backgroundColor: endingSoon ? COLORS.orange : "rgba(0,0,0,0.5)",
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Clock color="#fff" size={13} />
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>
                    {formatTimeLeft(listing.endsAt)}
                  </Text>
                </View>
              ) : (
                <View
                  style={{
                    backgroundColor:
                      listing.status === "completed" ? COLORS.green : COLORS.ink,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>
                    {listing.status === "completed"
                      ? "Completed ✓"
                      : listing.status === "paid"
                      ? "Paid — schedule pickup"
                      : "Ended"}
                  </Text>
                </View>
              )}
            </View>
          </SafeAreaView>

          {/* Photo dots */}
          {listing.photos.length > 1 ? (
            <View
              style={{
                position: "absolute",
                bottom: 12,
                left: 0,
                right: 0,
                flexDirection: "row",
                justifyContent: "center",
                gap: 6,
              }}
            >
              {listing.photos.map((_, i) => (
                <View
                  key={i}
                  style={{
                    width: photoIndex === i ? 20 : 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor:
                      photoIndex === i ? "#fff" : "rgba(255,255,255,0.5)",
                  }}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ padding: 18 }}>
          {/* Title + bid */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 6,
            }}
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: "800",
                color: COLORS.ink,
                flex: 1,
                paddingRight: 10,
              }}
            >
              {listing.title}
            </Text>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: COLORS.muted, fontSize: 11, fontWeight: "700" }}>
                {listing.bids.length > 0 ? "TOP BID" : "STARTS AT"}
              </Text>
              <Text style={{ color: COLORS.teal, fontSize: 28, fontWeight: "800" }}>
                {formatMoney(
                  listing.bids.length > 0 ? listing.currentBid : listing.minBid
                )}
              </Text>
            </View>
          </View>

          {/* Condition + location row */}
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              alignItems: "center",
              marginBottom: 16,
              flexWrap: "wrap",
            }}
          >
            <View
              style={{
                backgroundColor: COLORS.bg,
                borderWidth: 1,
                borderColor: COLORS.line,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: COLORS.inkSoft, fontSize: 12, fontWeight: "700" }}>
                {CONDITION_LABEL[listing.condition] ?? listing.condition}
              </Text>
            </View>
            <View
              style={{
                backgroundColor: `${pickupInfo.color}18`,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
              }}
            >
              <MapPin color={pickupInfo.color} size={12} />
              <Text
                style={{ color: pickupInfo.color, fontSize: 12, fontWeight: "700" }}
              >
                {pickupInfo.label}
              </Text>
            </View>
          </View>

          {/* Description */}
          <Text
            style={{
              color: COLORS.inkSoft,
              fontSize: 15,
              lineHeight: 22,
              marginBottom: 20,
            }}
          >
            {listing.description || "No description provided."}
          </Text>

          {/* Seller card */}
          <View
            style={{
              backgroundColor: "#fff",
              borderRadius: 16,
              padding: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              marginBottom: 20,
              borderWidth: 1,
              borderColor: COLORS.line,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: COLORS.tealLight,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: "800", color: COLORS.tealDark }}>
                {listing.sellerName.charAt(0)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 15 }}>
                {listing.sellerName}
              </Text>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                <Star color={COLORS.orange} size={13} fill={COLORS.orange} />
                <Text style={{ color: COLORS.inkSoft, fontSize: 13 }}>
                  {listing.sellerRating.toFixed(1)} · {listing.pickupAddress}
                </Text>
              </View>
            </View>
            {!isMe ? (
              <Pressable
                onPress={onChat}
                testID="chat-button"
                style={{
                  backgroundColor: COLORS.tealLight,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <MessageCircle color={COLORS.teal} size={16} />
                <Text style={{ color: COLORS.teal, fontWeight: "700", fontSize: 13 }}>
                  Chat
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Safety banner */}
          <View
            style={{
              backgroundColor: COLORS.tealLight,
              borderRadius: 14,
              padding: 14,
              flexDirection: "row",
              gap: 10,
              marginBottom: 20,
            }}
          >
            <ShieldCheck color={COLORS.tealDark} size={20} />
            <Text
              style={{ color: COLORS.tealDark, fontSize: 13, flex: 1, lineHeight: 19 }}
            >
              <Text style={{ fontWeight: "800" }}>Binding Bid — no renegotiation.</Text>
              {" "}Payment held in escrow. Released only after mutual pickup confirmation.
            </Text>
          </View>

          {/* Bid history */}
          {listing.bids.length > 0 ? (
            <View style={{ marginBottom: 20 }}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "800",
                  color: COLORS.ink,
                  marginBottom: 10,
                }}
              >
                {listing.bids.length} bid{listing.bids.length !== 1 ? "s" : ""}
              </Text>
              {listing.bids.slice(0, 5).map((bid, i) => (
                <View
                  key={bid.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: 10,
                    borderBottomWidth: i < listing.bids.length - 1 ? 1 : 0,
                    borderBottomColor: COLORS.line,
                  }}
                >
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor:
                        i === 0 ? COLORS.tealLight : COLORS.bg,
                      alignItems: "center",
                      justifyContent: "center",
                      marginRight: 10,
                    }}
                  >
                    <Text
                      style={{
                        fontWeight: "800",
                        color: i === 0 ? COLORS.tealDark : COLORS.muted,
                        fontSize: 13,
                      }}
                    >
                      {bid.bidderName.charAt(0)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 14 }}>
                      {bid.bidderId === session?.user?.id ? "You" : bid.bidderName}
                      {i === 0 ? (
                        <Text style={{ color: COLORS.teal }}> · leading</Text>
                      ) : null}
                    </Text>
                    <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                      {timeAgo(bid.placedAt)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "800",
                      color: i === 0 ? COLORS.teal : COLORS.inkSoft,
                    }}
                  >
                    {formatMoney(bid.amount)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <View
              style={{
                alignItems: "center",
                paddingVertical: 20,
                marginBottom: 20,
              }}
            >
              <Text style={{ fontSize: 30 }}>🏷️</Text>
              <Text
                style={{
                  color: COLORS.muted,
                  marginTop: 6,
                  fontWeight: "600",
                }}
              >
                No bids yet — be the first!
              </Text>
            </View>
          )}

          {/* Winner / paid notice */}
          {isWinner && listing.status === "ended" ? (
            <View
              style={{
                backgroundColor: COLORS.tealLight,
                borderRadius: 16,
                padding: 16,
                alignItems: "center",
                marginBottom: 20,
              }}
            >
              <Text style={{ fontSize: 28 }}>🎉</Text>
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: "800",
                  color: COLORS.tealDark,
                  marginTop: 4,
                }}
              >
                You won this auction!
              </Text>
              <Text
                style={{ color: COLORS.inkSoft, fontSize: 13, marginTop: 4 }}
              >
                Pay now to secure your item.
              </Text>
            </View>
          ) : null}

          {listing.status === "paid" ? (
            <View
              style={{
                backgroundColor: "#E8F5E9",
                borderRadius: 16,
                padding: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                marginBottom: 20,
              }}
            >
              <CheckCircle2 color={COLORS.green} size={24} />
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontWeight: "800",
                    color: COLORS.green,
                    fontSize: 15,
                  }}
                >
                  Payment confirmed!
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, marginTop: 2 }}>
                  Schedule your pickup via chat.
                </Text>
              </View>
            </View>
          ) : null}

          {listing.status === "completed" ? (
            <View
              style={{
                backgroundColor: "#E8F5E9",
                borderRadius: 16,
                padding: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                marginBottom: 20,
              }}
            >
              <CheckCircle2 color={COLORS.green} size={24} />
              <Text
                style={{ fontWeight: "800", color: COLORS.green, fontSize: 15 }}
              >
                Deal complete! ✓
              </Text>
            </View>
          ) : null}

          {/* My bid notice */}
          {myTopBid && listing.status === "live" ? (
            <View
              style={{
                backgroundColor:
                  listing.bids[0]?.bidderId === session?.user?.id
                    ? COLORS.tealLight
                    : "#FFF3E0",
                borderRadius: 14,
                padding: 14,
                marginBottom: 20,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Gavel
                color={
                  listing.bids[0]?.bidderId === session?.user?.id
                    ? COLORS.tealDark
                    : COLORS.orange
                }
                size={18}
              />
              <Text
                style={{
                  fontWeight: "700",
                  color:
                    listing.bids[0]?.bidderId === session?.user?.id
                      ? COLORS.tealDark
                      : COLORS.orange,
                  flex: 1,
                }}
              >
                {listing.bids[0]?.bidderId === session?.user?.id
                  ? `You're leading at ${formatMoney(myTopBid.amount)} 🎉`
                  : `You've been outbid! Raise your bid.`}
              </Text>
            </View>
          ) : null}

          {/* Spacer for CTA */}
          <View style={{ height: 80 }} />
        </View>
      </ScrollView>

      {/* CTA Footer */}
      {!isMe && listing.status === "live" ? (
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
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <Pressable testID="place-bid-button" onPress={onBid}>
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
                Place a bid · current {formatMoney(listing.currentBid)}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : null}

      {isWinner && listing.status === "ended" ? (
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
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <Pressable testID="pay-button" onPress={onPay}>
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
                Pay {formatMoney(listing.currentBid)} now
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : null}

      {listing.status === "paid" ? (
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
            paddingBottom: Math.max(insets.bottom, 16),
            flexDirection: "row",
            gap: 10,
          }}
        >
          <Pressable
            testID="pickup-confirm-button"
            onPress={onPickup}
            style={{ flex: 1 }}
          >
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
              <Text style={{ color: "#fff", fontSize: 16, fontWeight: "800" }}>
                Confirm pickup
              </Text>
            </LinearGradient>
          </Pressable>
          <Pressable
            onPress={onChat}
            testID="chat-cta-button"
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: COLORS.tealLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MessageCircle color={COLORS.teal} size={22} />
          </Pressable>
        </View>
      ) : null}

      {isMe && (listing.status === "ended" || listing.status === "paid") ? (
        <View style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: COLORS.line,
          padding: 16, paddingBottom: Math.max(insets.bottom, 16),
        }}>
          <Pressable
            testID="seller-sold-button"
            onPress={() => router.push(`/sold/${id}` as any)}
          >
            <LinearGradient
              colors={listing.status === "paid" ? [COLORS.teal, COLORS.tealDark] : [COLORS.orange, "#E55A00"]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={{
                height: 56, borderRadius: 28,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              <Text style={{ color: "#fff", fontSize: 16, fontWeight: "800" }}>
                {listing.status === "paid" ? "\uD83D\uDD12 Funds in escrow \u2014 Confirm pickup" : "\uD83C\uDF89 Item Sold \u2014 View details"}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : null}

      {isMe && listing.status === "live" ? (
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
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View
            style={{
              backgroundColor: COLORS.tealLight,
              borderRadius: 14,
              padding: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Gavel color={COLORS.tealDark} size={18} />
            <Text style={{ color: COLORS.tealDark, fontWeight: "700", flex: 1 }}>
              Your listing · {listing.bids.length} bids · top bid{" "}
              {formatMoney(listing.currentBid)}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
