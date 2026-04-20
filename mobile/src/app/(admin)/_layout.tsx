import React, { useEffect } from "react";
import { Tabs } from "expo-router";
import { router } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAdminSession } from "@/lib/auth/use-admin-session";
import { LayoutDashboard, Users, Tag, AlertTriangle, ShieldCheck } from "lucide-react-native";

export default function AdminLayout() {
  const { data: session, isLoading } = useAdminSession();

  useEffect(() => {
    if (!isLoading && !session?.user) {
      router.replace("/admin-login" as any);
    }
  }, [isLoading, session]);

  if (isLoading || !session?.user) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#0D1117",
          alignItems: "center",
          justifyContent: "center",
        }}
        testID="admin-loading"
      >
        <ActivityIndicator color="#00BFA5" size="large" />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#0D1117",
          borderTopColor: "rgba(255,255,255,0.1)",
          borderTopWidth: 1,
          paddingBottom: 4,
          height: 60,
        },
        tabBarActiveTintColor: "#00BFA5",
        tabBarInactiveTintColor: "#4A5568",
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="members"
        options={{
          title: "Members",
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="coupons"
        options={{
          title: "Coupons",
          tabBarIcon: ({ color, size }) => <Tag color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="disputes"
        options={{
          title: "Disputes",
          tabBarIcon: ({ color, size }) => (
            <AlertTriangle color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="escrow"
        options={{
          title: "Escrow",
          tabBarIcon: ({ color, size }) => <ShieldCheck color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
