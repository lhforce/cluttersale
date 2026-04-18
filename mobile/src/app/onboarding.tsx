import React, { useRef, useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { Camera, Gavel, HandCoins, ChevronRight } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";

const { width: SCREEN_W } = Dimensions.get("window");

const slides = [
  {
    icon: Camera,
    accent: COLORS.orange,
    title: "Snap",
    headline: "Point. Shoot. Post in 60 seconds.",
    subtitle:
      "That thing in your garage? Three photos and it's up. No haggling, no drama.",
  },
  {
    icon: Gavel,
    accent: COLORS.teal,
    title: "Auction",
    headline: "Locals bid from their couch.",
    subtitle:
      "Short 24–48 hour auctions. Neighbors within a few miles battle for your stuff.",
  },
  {
    icon: HandCoins,
    accent: COLORS.orange,
    title: "Sold",
    headline: "Safe pickup. Instant cash.",
    subtitle:
      "Money is held in escrow. Both tap 'done' at pickup — cash hits your wallet immediately.",
  },
];

export default function Onboarding() {
  const router = useRouter();
  const completeOnboarding = useClutterStore((s) => s.completeOnboarding);
  const scrollRef = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    if (p !== page) setPage(p);
  };

  const next = () => {
    Haptics.selectionAsync();
    if (page < slides.length - 1) {
      scrollRef.current?.scrollTo({ x: (page + 1) * SCREEN_W, animated: true });
    } else {
      completeOnboarding();
      router.replace("/(tabs)");
    }
  };

  const skip = () => {
    completeOnboarding();
    router.replace("/(tabs)");
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }} testID="onboarding-screen">
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <View className="flex-row justify-end px-6 pt-2">
          <Pressable onPress={skip} testID="skip-button" hitSlop={12}>
            <Text style={{ color: COLORS.muted, fontSize: 15, fontWeight: "600" }}>
              Skip
            </Text>
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={{ flex: 1 }}
        >
          {slides.map((s, i) => (
            <Slide key={i} slide={s} index={i} activePage={page} />
          ))}
        </ScrollView>

        <View className="px-8 pb-6">
          <View className="flex-row justify-center mb-6" style={{ gap: 8 }}>
            {slides.map((_, i) => (
              <View
                key={i}
                style={{
                  width: page === i ? 24 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: page === i ? COLORS.teal : COLORS.line,
                }}
              />
            ))}
          </View>

          <Pressable
            onPress={next}
            testID="onboarding-next"
            className="active:opacity-90"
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
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>
                {page === slides.length - 1 ? "Start selling" : "Next"}
              </Text>
              <ChevronRight color="#fff" size={22} />
            </LinearGradient>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Slide({
  slide,
  index,
  activePage,
}: {
  slide: (typeof slides)[number];
  index: number;
  activePage: number;
}) {
  const Icon = slide.icon;
  const scale = useSharedValue(0.9);

  useEffect(() => {
    scale.value = withSpring(activePage === index ? 1 : 0.9, {
      damping: 14,
      stiffness: 120,
    });
  }, [activePage, index, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={{ width: SCREEN_W }} className="flex-1 items-center justify-center px-8">
      <Animated.View
        style={[
          {
            width: 220,
            height: 220,
            borderRadius: 110,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 40,
            backgroundColor: `${slide.accent}15`,
          },
          animatedStyle,
        ]}
      >
        <View
          style={{
            width: 150,
            height: 150,
            borderRadius: 75,
            backgroundColor: slide.accent,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: slide.accent,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.3,
            shadowRadius: 20,
            elevation: 10,
          }}
        >
          <Icon color="#fff" size={72} strokeWidth={2.2} />
        </View>
      </Animated.View>

      <Text
        style={{
          fontSize: 13,
          fontWeight: "700",
          letterSpacing: 2,
          color: slide.accent,
          marginBottom: 12,
        }}
      >
        {slide.title.toUpperCase()}
      </Text>

      <Text
        style={{
          fontSize: 28,
          fontWeight: "800",
          color: COLORS.ink,
          textAlign: "center",
          marginBottom: 14,
          lineHeight: 34,
        }}
      >
        {slide.headline}
      </Text>

      <Text
        style={{
          fontSize: 16,
          color: COLORS.inkSoft,
          textAlign: "center",
          lineHeight: 24,
          paddingHorizontal: 8,
        }}
      >
        {slide.subtitle}
      </Text>
    </View>
  );
}
