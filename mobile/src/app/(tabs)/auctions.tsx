import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Gavel } from "lucide-react-native";
import { useSafeTop } from "@/lib/useSafeTop";
import { COLORS } from "@/lib/theme";
import { formatMoney, formatTimeLeft } from "@/lib/format";
import type { Listing } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import { authClient } from "@/lib/auth/auth-client";
import { transformListing } from "@/lib/utils/transform";
import type { BackendListing } from "@/lib/utils/transform";

const TABS = ["Selling", "Bidding", "Won", "Done"] as const;
type Tab = (typeof TABS)[number];

function AuctionRow({ listing, role, currentUserId }: { listing: Listing; role: "seller" | "buyer"; currentUserId: string }) {
  const router = useRouter();
  const isLeading = listing.bids[0]?.bidderId === currentUserId;
  const endingSoon = listing.endsAt - Date.now() < 2 * 60 * 60 * 1000;

  const statusColor =
    listing.status === "completed"
      ? COLORS.green
      : listing.status === "paid"
      ? COLORS.teal
      : listing.status === "ended"
      ? COLORS.orange
      : isLeading
      ? COLORS.teal
      : COLORS.orange;

  const statusLabel =
    listing.status === "completed"
      ? "Completed ✓"
      : listing.status === "paid"
      ? "Paid — arrange pickup"
      : listing.status === "ended"
      ? role === "buyer" ? "You won! Pay now" : "Ended — awaiting payment"
      : role === "buyer"
      ? isLeading
        ? `Leading · ${formatTimeLeft(listing.endsAt)}`
        : `Outbid · ${formatTimeLeft(listing.endsAt)}`
      : `${listing.bids.length} bids · ${formatTimeLeft(listing.endsAt)}`;

  return (
    <Pressable
      testID={`auction-row-${listing.id}`}
      onPress={() => router.push(`/listing/${listing.id}` as any)}
      className="active:opacity-90"
      style={{
        backgroundColor: "#fff",
        borderRadius: 16,
        marginBottom: 12,
        flexDirection: "row",
        overflow: "hidden",
        borderWidth: 1,
        borderColor: COLORS.line,
      }}
    >
      <Image
        source={{ uri: listing.photos[0] }}
        style={{ width: 90, height: 90, backgroundColor: COLORS.tealLight }}
        contentFit="cover"
      />
      <View style={{ flex: 1, padding: 12, justifyContent: "space-between" }}>
        <Text
          numberOfLines={1}
          style={{ fontWeight: "800", color: COLORS.ink, fontSize: 15 }}
        >
          {listing.title}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "800", color: COLORS.teal }}>
            {formatMoney(listing.currentBid)}
          </Text>
          <View
            style={{
              backgroundColor: `${statusColor}18`,
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 999,
            }}
          >
            <Text
              style={{
                color: statusColor,
                fontSize: 11,
                fontWeight: "700",
              }}
            >
              {statusLabel}
            </Text>
          </View>
        </View>
        {listing.status === "ended" && role === "buyer" ? (
          <Pressable
            testID={`pay-now-${listing.id}`}
            onPress={(e) => {
              e.stopPropagation();
              router.push(`/pay/${listing.id}` as any);
            }}
            style={{
              backgroundColor: COLORS.orange,
              borderRadius: 8,
              paddingVertical: 6,
              alignItems: "center",
              marginTop: 4,
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 13 }}>
              Pay {formatMoney(listing.currentBid)}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

export default function AuctionsScreen() {
  const topPadding = useSafeTop();
  const [activeTab, setActiveTab] = useState<Tab>("Selling");
  const { data: session } = authClient.useSession();
  const currentUserId = session?.user?.id ?? "";

  const { data: myListingsData, isLoading: sellLoading } = useQuery({
    queryKey: ["my-listings"],
    queryFn: () => api.get<{ listings: BackendListing[] }>("/api/users/me/listings"),
    enabled: !!session,
    staleTime: 15000,
  });

  const { data: myBidsData, isLoading: bidLoading } = useQuery({
    queryKey: ["my-bids"],
    queryFn: () => api.get<{ listings: BackendListing[] }>("/api/users/me/bids"),
    enabled: !!session,
    staleTime: 15000,
  });

  const myListings = (myListingsData?.listings ?? []).map(transformListing);
  const biddingListings = (myBidsData?.listings ?? []).map(transformListing);

  const selling = myListings.filter(
    (l) => l.status === "live" || l.status === "ended" || l.status === "paid"
  );
  const bidding = biddingListings.filter((l) => l.status === "live");
  const won = biddingListings.filter(
    (l) =>
      (l.status === "ended" || l.status === "paid") &&
      l.bids[0]?.bidderId === currentUserId
  );
  const done = [...myListings, ...biddingListings].filter(
    (l) =>
      l.status === "completed" &&
      (l.sellerId === currentUserId || l.bids[0]?.bidderId === currentUserId)
  );

  const data =
    activeTab === "Selling"
      ? selling
      : activeTab === "Bidding"
      ? bidding
      : activeTab === "Won"
      ? won
      : done;

  const counts: Record<Tab, number> = {
    Selling: selling.length,
    Bidding: bidding.length,
    Won: won.length,
    Done: done.length,
  };

  const isLoading = sellLoading || bidLoading;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <LinearGradient
        colors={[COLORS.teal, COLORS.tealDark]}
        style={{ paddingBottom: 0, paddingTop: topPadding }}
      >
          <View className="px-5 pt-2 pb-5">
            <Text
              style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 }}
            >
              MY AUCTIONS
            </Text>
            <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", marginTop: 2 }}>
              Track your deals
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{
              paddingHorizontal: 14,
              paddingBottom: 14,
              gap: 6,
            }}
          >
            {TABS.map((t) => {
              const active = activeTab === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setActiveTab(t)}
                  testID={`tab-${t.toLowerCase()}`}
                  style={{
                    paddingHorizontal: 18,
                    paddingVertical: 10,
                    borderRadius: 999,
                    backgroundColor: active
                      ? "#fff"
                      : "rgba(255,255,255,0.18)",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text
                    style={{
                      color: active ? COLORS.tealDark : "#fff",
                      fontWeight: "700",
                      fontSize: 14,
                    }}
                  >
                    {t}
                  </Text>
                  {counts[t] > 0 ? (
                    <View
                      style={{
                        backgroundColor: active ? COLORS.teal : "rgba(255,255,255,0.35)",
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        style={{
                          color: "#fff",
                          fontSize: 11,
                          fontWeight: "800",
                        }}
                      >
                        {counts[t]}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
      </LinearGradient>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={COLORS.teal} />
        </View>
      ) : (
        <FlatList
          testID="auctions-list"
          data={data}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => (
            <AuctionRow
              listing={item}
              role={item.sellerId === currentUserId ? "seller" : "buyer"}
              currentUserId={currentUserId}
            />
          )}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ListEmptyComponent={
            <View className="items-center justify-center py-20 px-6">
              <Text style={{ fontSize: 44 }}>
                {activeTab === "Selling"
                  ? "📦"
                  : activeTab === "Bidding"
                  ? "🏷️"
                  : activeTab === "Won"
                  ? "🎉"
                  : "✅"}
              </Text>
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: "700",
                  color: COLORS.ink,
                  marginTop: 10,
                }}
              >
                {activeTab === "Selling"
                  ? "Nothing listed yet"
                  : activeTab === "Bidding"
                  ? "No active bids"
                  : activeTab === "Won"
                  ? "No wins yet"
                  : "No completed deals"}
              </Text>
              <Text
                style={{
                  color: COLORS.muted,
                  textAlign: "center",
                  marginTop: 6,
                }}
              >
                {activeTab === "Selling"
                  ? "Tap the + button to post your first item."
                  : activeTab === "Bidding"
                  ? "Browse and bid on something nearby!"
                  : activeTab === "Won"
                  ? "Win an auction and it appears here."
                  : "Completed deals show up here."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
