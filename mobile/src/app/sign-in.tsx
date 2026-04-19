import React, { useState } from "react";
import { View, Text, TextInput, Pressable, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { LogIn, ChevronRight } from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { useSafeTop } from "@/lib/useSafeTop";
import { authClient } from "@/lib/auth/auth-client";
import { useClutterStore } from "@/lib/state/clutter-store";

export default function SignInScreen() {
  const router = useRouter();
  const topPadding = useSafeTop();
  const setProfileSetupComplete = useClutterStore((s) => s.setProfileSetupComplete);
  const completeOnboarding = useClutterStore((s) => s.completeOnboarding);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(result.error.message ?? "Sign in failed. Check your credentials.");
        return;
      }
      // Ensure app thinks user is set up
      setProfileSetupComplete(true);
      completeOnboarding();
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["bottom"]}>
        <View style={{ paddingTop: topPadding + 24, paddingHorizontal: 24, flex: 1 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: `${COLORS.teal}18`,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 24,
            }}
          >
            <LogIn color={COLORS.teal} size={28} />
          </View>
          <Text
            style={{
              fontSize: 28,
              fontWeight: "900",
              color: COLORS.ink,
              marginBottom: 8,
              letterSpacing: -0.5,
            }}
          >
            Welcome back
          </Text>
          <Text
            style={{
              fontSize: 15,
              color: COLORS.inkSoft,
              marginBottom: 32,
              lineHeight: 22,
            }}
          >
            Sign in to your clutter.sale account.
          </Text>

          <TextInput
            testID="signin-email"
            value={email}
            onChangeText={setEmail}
            placeholder="your@email.com"
            placeholderTextColor={COLORS.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoFocus
            style={{
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: COLORS.line,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 14,
              fontSize: 16,
              color: COLORS.ink,
              marginBottom: 12,
            }}
          />
          <TextInput
            testID="signin-password"
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={COLORS.muted}
            secureTextEntry
            style={{
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: COLORS.line,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 14,
              fontSize: 16,
              color: COLORS.ink,
              marginBottom: 12,
            }}
          />

          {error ? (
            <Text
              testID="signin-error"
              style={{ color: "#ef4444", fontSize: 13, fontWeight: "600", marginBottom: 12 }}
            >
              {error}
            </Text>
          ) : null}

          <Pressable onPress={handleSignIn} disabled={loading} testID="signin-button">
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
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>Sign In</Text>
                  <ChevronRight color="#fff" size={20} />
                </>
              )}
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={() => router.push("/profile-setup")}
            style={{ alignItems: "center", paddingVertical: 16 }}
          >
            <Text style={{ color: COLORS.muted, fontSize: 15 }}>
              New here?{" "}
              <Text style={{ color: COLORS.teal, fontWeight: "700" }}>Create an account</Text>
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
