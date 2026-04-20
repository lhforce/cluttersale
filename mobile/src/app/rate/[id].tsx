import React, { useState } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation } from "@tanstack/react-query";
import { Star, CheckCircle2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { authClient } from "@/lib/auth/auth-client";
import { COLORS } from "@/lib/theme";

export default function RateScreen() {
  const { id, toName, role } = useLocalSearchParams<{ id: string; toName: string; role: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [score, setScore] = useState<number>(0);
  const [comment, setComment] = useState<string>("");
  const [done, setDone] = useState<boolean>(false);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      const r = await fetch(`${baseUrl}/api/ratings/${id}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Cookie: authClient.getCookie() },
        body: JSON.stringify({ score, comment: comment.trim() || undefined }),
      });
      const json = await r.json() as { data?: unknown; error?: { message: string } };
      if (r.status === 409) throw new Error("already_rated");
      if (!json.data) throw new Error(json.error?.message ?? "Failed");
      return json.data;
    },
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(true);
      setTimeout(() => router.back(), 1500);
    },
  });

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", gap: 12 }}>
        <CheckCircle2 color={COLORS.green} size={72} />
        <Text style={{ fontSize: 22, fontWeight: "800", color: COLORS.ink }}>Rating submitted!</Text>
        <Text style={{ color: COLORS.muted, fontSize: 14 }}>Thanks for helping the community</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={{ flex: 1, backgroundColor: "#fff", paddingHorizontal: 24, paddingTop: 32 }}>
        {/* Title */}
        <Text style={{ fontSize: 26, fontWeight: "800", color: COLORS.ink, marginBottom: 4 }}>
          Rate {toName ?? "your counterparty"}
        </Text>
        <Text style={{ color: COLORS.muted, fontSize: 15, marginBottom: 32 }}>
          How was your experience with this {role === "seller" ? "seller" : "buyer"}?
        </Text>

        {/* Stars */}
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, marginBottom: 32 }} testID="star-picker">
          {[1, 2, 3, 4, 5].map((s) => (
            <Pressable key={s} onPress={() => setScore(s)} testID={`star-${s}`} style={{ padding: 4 }}>
              <Star
                size={44}
                color={s <= score ? COLORS.orange : "#D1D5DB"}
                fill={s <= score ? COLORS.orange : "transparent"}
              />
            </Pressable>
          ))}
        </View>

        {/* Star label */}
        {score > 0 ? (
          <Text style={{ textAlign: "center", color: COLORS.orange, fontWeight: "700", fontSize: 16, marginBottom: 24 }}>
            {["", "Poor", "Fair", "Good", "Great", "Excellent!"][score]}
          </Text>
        ) : (
          <Text style={{ textAlign: "center", color: COLORS.muted, fontSize: 14, marginBottom: 24 }}>
            Tap a star to rate
          </Text>
        )}

        {/* Comment */}
        <TextInput
          value={comment}
          onChangeText={setComment}
          placeholder="Share your experience (optional)"
          placeholderTextColor={COLORS.muted}
          multiline
          maxLength={200}
          testID="rating-comment-input"
          style={{
            backgroundColor: COLORS.bg,
            borderRadius: 14,
            padding: 14,
            fontSize: 15,
            color: COLORS.ink,
            minHeight: 100,
            textAlignVertical: "top",
            borderWidth: 1,
            borderColor: COLORS.line,
            marginBottom: 8,
          }}
        />
        <Text style={{ color: COLORS.muted, fontSize: 12, textAlign: "right", marginBottom: 32 }}>
          {comment.length}/200
        </Text>

        {/* Error */}
        {submitMutation.isError && (submitMutation.error as Error)?.message === "already_rated" ? (
          <Text style={{ color: COLORS.orange, textAlign: "center", marginBottom: 16 }}>
            You've already rated this deal.
          </Text>
        ) : submitMutation.isError ? (
          <Text style={{ color: COLORS.danger, textAlign: "center", marginBottom: 16 }}>
            Something went wrong. Try again.
          </Text>
        ) : null}

        {/* Submit */}
        <Pressable
          testID="submit-rating-button"
          onPress={() => submitMutation.mutate()}
          disabled={score === 0 || submitMutation.isPending}
          style={{ opacity: score === 0 ? 0.4 : 1 }}
        >
          <LinearGradient
            colors={[COLORS.teal, COLORS.tealDark]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={{ height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" }}
          >
            {submitMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>Submit Rating</Text>
            )}
          </LinearGradient>
        </Pressable>

        <View style={{ height: Math.max(insets.bottom, 20) }} />
      </View>
    </KeyboardAvoidingView>
  );
}
