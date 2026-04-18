import React from "react";
import { View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Clock, MapPin, Gavel } from "lucide-react-native";
import { useRouter } from "expo-router";
import { COLORS } from "@/lib/theme";
import type { Listing } from "@/lib/types";
import { formatMoney, formatTimeLeft, formatDistance } from "@/lib/format";

function PickupPill({ type }: { type: Listing["pickupType"] }) {
  const map = {
    porch: { label: "Porch", color: "#3A6FB3", bg: "#E6EEF8" },
    store: { label: "Store", color: "#2E7D32", bg: "#E6F3E7" },
    publicSpot: { label: "Safe Spot", color: "#2E7D32", bg: "#E6F3E7" },
  } as const;
  const s = map[type];
  return (
    <View
      style={{
        backgroundColor: s.bg,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
      }}
    >
      <Text style={{ color: s.color, fontSize: 11, fontWeight: "700" }}>
        {s.label}
      </Text>
    </View>
  );
}

export function ListingCard({ listing }: { listing: Listing }) {
  const router = useRouter();
  const endingSoon = listing.endsAt - Date.now() < 2 * 60 * 60 * 1000;

  return (
    <Pressable
      testID={`listing-card-${listing.id}`}
      onPress={() => router.push(`/listing/${listing.id}` as any)}
      className="active:opacity-90"
      style={{
        backgroundColor: COLORS.card,
        borderRadius: 20,
        marginBottom: 16,
        overflow: "hidden",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
      }}
    >
      <View style={{ position: "relative" }}>
        <Image
          source={{ uri: listing.photos[0] }}
          style={{ width: "100%", height: 220, backgroundColor: COLORS.tealLight }}
          contentFit="cover"
        />
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.55)"]}
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 80,
          }}
        />
        <View
          style={{
            position: "absolute",
            top: 12,
            left: 12,
            flexDirection: "row",
            gap: 6,
          }}
        >
          <PickupPill type={listing.pickupType} />
        </View>

        <View
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            backgroundColor: endingSoon ? COLORS.orange : "rgba(0,0,0,0.55)",
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <Clock color="#fff" size={12} strokeWidth={2.5} />
          <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
            {formatTimeLeft(listing.endsAt)}
          </Text>
        </View>

        <View
          style={{
            position: "absolute",
            bottom: 12,
            left: 14,
            right: 14,
            flexDirection: "row",
            alignItems: "flex-end",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text
              numberOfLines={1}
              style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}
            >
              {listing.title}
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                marginTop: 2,
              }}
            >
              <MapPin color="#fff" size={12} />
              <Text style={{ color: "#fff", fontSize: 12, opacity: 0.9 }}>
                {formatDistance(listing.distanceMiles)} • {listing.pickupAddress}
              </Text>
            </View>
          </View>

          <View
            style={{
              backgroundColor: COLORS.teal,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 12,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#E0F7F4", fontSize: 9, fontWeight: "700" }}>
              {listing.bids.length > 0 ? "TOP BID" : "STARTS AT"}
            </Text>
            <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>
              {formatMoney(
                listing.bids.length > 0 ? listing.currentBid : listing.minBid
              )}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={{
          paddingHorizontal: 14,
          paddingVertical: 10,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Gavel color={COLORS.muted} size={14} />
          <Text style={{ color: COLORS.inkSoft, fontSize: 13 }}>
            {listing.bids.length} {listing.bids.length === 1 ? "bid" : "bids"}
          </Text>
          <Text style={{ color: COLORS.line }}>•</Text>
          <Text style={{ color: COLORS.inkSoft, fontSize: 13 }}>
            {listing.sellerName} ★ {listing.sellerRating.toFixed(1)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
