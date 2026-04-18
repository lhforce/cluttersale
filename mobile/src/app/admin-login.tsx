import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { adminAuthClient } from "@/lib/auth/admin-auth-client";
import { useInvalidateAdminSession } from "@/lib/auth/use-admin-session";
import { adminApi } from "@/lib/api/admin-api";

export default function AdminLogin() {
  const [email, setEmail] = useState("admin@cluttersale.com");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const invalidateSession = useInvalidateAdminSession();

  const handleLogin = async () => {
    if (!email || !password) return;
    setLoading(true);
    try {
      const result = await adminAuthClient.signIn.email({
        email,
        password,
      });
      if (result.error) {
        Alert.alert("Login Failed", result.error.message ?? "Invalid credentials");
        return;
      }
      await invalidateSession();
      // Check if user is actually admin
      try {
        await adminApi.get("/api/admin/kpis");
        router.replace("/(admin)" as any);
      } catch {
        await adminAuthClient.signOut();
        await invalidateSession();
        Alert.alert("Access Denied", "This account does not have admin privileges.");
      }
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={["#0D1117", "#0D1F2D", "#0D1117"]} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, justifyContent: "center", paddingHorizontal: 32 }}
      >
        {/* Logo / Header */}
        <View style={{ alignItems: "center", marginBottom: 48 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              backgroundColor: "#00BFA5",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <Text style={{ fontSize: 28, color: "#fff" }}>{"⚡"}</Text>
          </View>
          <Text
            style={{
              fontSize: 28,
              fontWeight: "700",
              color: "#fff",
              letterSpacing: -0.5,
            }}
          >
            Admin Console
          </Text>
          <Text style={{ fontSize: 14, color: "#8B9BA8", marginTop: 6 }}>
            clutter.sale management portal
          </Text>
        </View>

        {/* Form Card */}
        <View
          style={{
            backgroundColor: "rgba(255,255,255,0.05)",
            borderRadius: 20,
            padding: 24,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.1)",
          }}
        >
          <Text
            style={{
              color: "#8B9BA8",
              fontSize: 12,
              fontWeight: "600",
              letterSpacing: 1,
              marginBottom: 8,
            }}
          >
            EMAIL
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            testID="admin-email-input"
            style={{
              backgroundColor: "rgba(255,255,255,0.08)",
              borderRadius: 12,
              padding: 14,
              color: "#fff",
              fontSize: 15,
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
              marginBottom: 16,
            }}
            placeholderTextColor="#4A5568"
            placeholder="admin@example.com"
          />

          <Text
            style={{
              color: "#8B9BA8",
              fontSize: 12,
              fontWeight: "600",
              letterSpacing: 1,
              marginBottom: 8,
            }}
          >
            PASSWORD
          </Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            testID="admin-password-input"
            style={{
              backgroundColor: "rgba(255,255,255,0.08)",
              borderRadius: 12,
              padding: 14,
              color: "#fff",
              fontSize: 15,
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
              marginBottom: 24,
            }}
            placeholderTextColor="#4A5568"
            placeholder="••••••••"
          />

          <TouchableOpacity
            onPress={handleLogin}
            disabled={loading}
            testID="admin-login-button"
            style={{
              backgroundColor: "#00BFA5",
              borderRadius: 14,
              padding: 16,
              alignItems: "center",
            }}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
                Sign In
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => router.back()}
          style={{ marginTop: 24, alignItems: "center" }}
        >
          <Text style={{ color: "#8B9BA8", fontSize: 14 }}>{"← Back to App"}</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
