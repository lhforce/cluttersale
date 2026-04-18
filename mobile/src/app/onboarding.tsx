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
import { Camera, Gavel, Handshake, ChevronRight } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/lib/theme";

const { width: SCREEN_W } = Dimensions.get("window");

// Page 0 = welcome, pages 1-3 = feature slides
const slides = [
  {
    icon: Camera,
    accent: COLORS.orange,
    label: "SNAP",
    headline: "Point. Shoot.\nPost in 60 seconds.",
    subtitle:
      "Got junk in your garage? Snap three quick photos and it's live. No listing fees, no drama.",
  },
  {
    icon: Gavel,
    accent: COLORS.teal,
    label: "AUCTION",
    headline: "Locals bid while\nyou relax on the couch.",
    subtitle:
      "Short 24–48 hour auctions. Neighbors within a few miles battle it out — you just watch the bids roll in.",
  },
  {
    icon: Handshake,
    accent: COLORS.orange,
    label: "SOLD",
    headline: "Safe pickup.\nInstant cash.",
    subtitle:
      "Cash held in escrow. Both of you tap 'done' at pickup — porch, store, or safe spot. Done.",
  },
];

const TOTAL_PAGES = 1 + slides.length; // welcome + slides

export default function Onboarding() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    if (p !== page) setPage(p);
  };

  const next = () => {
    Haptics.selectionAsync();
    if (page < TOTAL_PAGES - 1) {
      scrollRef.current?.scrollTo({ x: (page + 1) * SCREEN_W, animated: true });
    } else {
      router.replace("/profile-setup");
    }
  };

  const isWelcome = page === 0;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }} testID="onboarding-screen">
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        {/* Skip button — hidden on welcome */}
        <View className="flex-row justify-end px-6 pt-2" style={{ minHeight: 36 }}>
          {!isWelcome ? (
            <Pressable
              onPress={() => router.replace("/profile-setup")}
              testID="skip-button"
              hitSlop={12}
            >
              <Text style={{ color: COLORS.muted, fontSize: 15, fontWeight: "600" }}>Skip</Text>
            </Pressable>
          ) : null}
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
          {/* Welcome page */}
          <WelcomePage width={SCREEN_W} onStart={next} />

          {/* Feature slides */}
          {slides.map((s, i) => (
            <Slide key={i} slide={s} index={i} activePage={page - 1} />
          ))}
        </ScrollView>

        {/* Bottom nav — hidden on welcome (welcome has its own button) */}
        {!isWelcome ? (
          <View className="px-8 pb-6">
            {/* Dots */}
            <View className="flex-row justify-center mb-6" style={{ gap: 8 }}>
              {slides.map((_, i) => (
                <View
                  key={i}
                  style={{
                    width: page - 1 === i ? 24 : 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: page - 1 === i ? COLORS.teal : COLORS.line,
                  }}
                />
              ))}
            </View>

            <Pressable onPress={next} testID="onboarding-next" className="active:opacity-90">
              <LinearGradient
                colors={[COLORS.teal, COLORS.tealDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  height: 58,
                  borderRadius: 29,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Text style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>
                  {page === TOTAL_PAGES - 1 ? "Let's go!" : "Next"}
                </Text>
                <ChevronRight color="#fff" size={22} />
              </LinearGradient>
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

function WelcomePage({ width, onStart }: { width: number; onStart: () => void }) {
  return (
    <View
      style={{ width, flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}
    >
      {/* Logo area */}
      <View style={{ alignItems: "center", marginBottom: 40 }}>
        {/* Logo placeholder — circular emblem with teal + orange */}
        <View
          style={{
            width: 120,
            height: 120,
            borderRadius: 60,
            backgroundColor: COLORS.teal,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 20,
            shadowColor: COLORS.teal,
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.35,
            shadowRadius: 24,
            elevation: 12,
          }}
        >
          {/* Inner orange dot */}
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: COLORS.orange,
              shadowColor: COLORS.orange,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.4,
              shadowRadius: 8,
              elevation: 6,
            }}
          />
        </View>

        <Text
          style={{
            fontSize: 36,
            fontWeight: "900",
            color: COLORS.ink,
            letterSpacing: -1,
          }}
        >
          clutter
          <Text style={{ color: COLORS.teal }}>.</Text>
          <Text style={{ color: COLORS.orange }}>sale</Text>
        </Text>
      </View>

      <Text
        style={{
          fontSize: 26,
          fontWeight: "800",
          color: COLORS.ink,
          textAlign: "center",
          lineHeight: 32,
          marginBottom: 16,
        }}
      >
        Welcome to Clutter.sale
      </Text>

      <Text
        style={{
          fontSize: 16,
          color: COLORS.inkSoft,
          textAlign: "center",
          lineHeight: 26,
          marginBottom: 48,
          paddingHorizontal: 8,
        }}
      >
        Turn your garage clutter into quick cash. Snap photos, let locals bid, and get it gone —
        without the hassle of a yard sale or Goodwill run.
      </Text>

      <Pressable onPress={onStart} testID="welcome-start-button" style={{ width: "100%" }}>
        <LinearGradient
          colors={[COLORS.teal, COLORS.tealDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            height: 60,
            borderRadius: 30,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: COLORS.teal,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.3,
            shadowRadius: 16,
            elevation: 8,
          }}
        >
          <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>Let's get started</Text>
        </LinearGradient>
      </Pressable>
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
  const scale = useSharedValue(0.88);

  useEffect(() => {
    scale.value = withSpring(activePage === index ? 1 : 0.88, {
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
            width: 200,
            height: 200,
            borderRadius: 100,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 44,
            backgroundColor: `${slide.accent}14`,
          },
          animatedStyle,
        ]}
      >
        <View
          style={{
            width: 140,
            height: 140,
            borderRadius: 70,
            backgroundColor: slide.accent,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: slide.accent,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.35,
            shadowRadius: 20,
            elevation: 10,
          }}
        >
          <Icon color="#fff" size={68} strokeWidth={2} />
        </View>
      </Animated.View>

      <Text
        style={{
          fontSize: 12,
          fontWeight: "800",
          letterSpacing: 3,
          color: slide.accent,
          marginBottom: 14,
        }}
      >
        {slide.label}
      </Text>

      <Text
        style={{
          fontSize: 30,
          fontWeight: "900",
          color: COLORS.ink,
          textAlign: "center",
          marginBottom: 16,
          lineHeight: 36,
          letterSpacing: -0.5,
        }}
      >
        {slide.headline}
      </Text>

      <Text
        style={{
          fontSize: 16,
          color: COLORS.inkSoft,
          textAlign: "center",
          lineHeight: 25,
          paddingHorizontal: 8,
        }}
      >
        {slide.subtitle}
      </Text>
    </View>
  );
}
