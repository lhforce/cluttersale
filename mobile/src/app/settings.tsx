import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Switch, Linking } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Slider from "@react-native-community/slider";
import * as Notifications from "expo-notifications";
import { ArrowLeft, MapPin, Bell } from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";

export default function SettingsScreen() {
  const router = useRouter();
  const user = useClutterStore((s) => s.user);
  const searchRadius = useClutterStore((s) => s.searchRadius);
  const setSearchRadius = useClutterStore((s) => s.setSearchRadius);
  const setUserName = useClutterStore((s) => s.setUserName);
  const notificationsEnabled = useClutterStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useClutterStore((s) => s.setNotificationsEnabled);

  const [name, setName] = useState(user.name);
  const [radius, setRadius] = useState(searchRadius);

  const handleNotificationsToggle = async (value: boolean) => {
    if (value) {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status === "granted") {
        setNotificationsEnabled(true);
      } else {
        Linking.openSettings();
      }
    } else {
      setNotificationsEnabled(false);
    }
  };

  const save = () => {
    if (name.trim()) setUserName(name.trim());
    setSearchRadius(radius);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: COLORS.line }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 14,
            gap: 12,
          }}
        >
          <Pressable
            onPress={() => router.back()}
            testID="settings-back"
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: COLORS.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft color={COLORS.ink} size={20} />
          </Pressable>
          <Text style={{ fontSize: 20, fontWeight: "800", color: COLORS.ink, flex: 1 }}>
            Settings
          </Text>
          <Pressable
            onPress={save}
            testID="save-settings"
            style={{
              backgroundColor: COLORS.teal,
              paddingHorizontal: 18,
              paddingVertical: 8,
              borderRadius: 999,
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "700" }}>Save</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {/* Name */}
        <Section icon={<Text style={{ fontSize: 18 }}>👤</Text>} title="Display name">
          <TextInput
            testID="name-input"
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={COLORS.muted}
            style={{
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: COLORS.line,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 14,
              fontSize: 16,
              color: COLORS.ink,
            }}
          />
        </Section>

        {/* Radius */}
        <Section
          icon={<MapPin color={COLORS.teal} size={18} />}
          title={`Search radius · ${radius} miles`}
        >
          <Slider
            testID="radius-slider"
            minimumValue={5}
            maximumValue={50}
            step={5}
            value={radius}
            onValueChange={setRadius}
            minimumTrackTintColor={COLORS.teal}
            maximumTrackTintColor={COLORS.line}
            thumbTintColor={COLORS.teal}
            style={{ height: 40 }}
          />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: COLORS.muted, fontSize: 12 }}>5 mi</Text>
            <Text style={{ color: COLORS.muted, fontSize: 12 }}>50 mi</Text>
          </View>
        </Section>

        {/* Notifications */}
        <Section
          icon={<Bell color={COLORS.orange} size={18} />}
          title="Push notifications"
        >
          <View
            style={{
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: COLORS.line,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ color: COLORS.ink, fontSize: 15 }}>
              {notificationsEnabled ? "Enabled" : "Disabled"}
            </Text>
            <Switch
              testID="notifications-toggle"
              value={notificationsEnabled}
              onValueChange={handleNotificationsToggle}
              trackColor={{ false: COLORS.line, true: COLORS.orange }}
              thumbColor="#fff"
            />
          </View>
        </Section>

        {/* Legal */}
        <View
          style={{
            backgroundColor: COLORS.bg,
            borderRadius: 14,
            padding: 16,
            borderWidth: 1,
            borderColor: COLORS.line,
          }}
        >
          <Text style={{ fontWeight: "800", color: COLORS.ink, marginBottom: 8 }}>
            Legal & Safety
          </Text>
          <Text style={{ color: COLORS.muted, fontSize: 13, lineHeight: 19 }}>
            clutter.sale is a peer-to-peer marketplace platform. We connect buyers and sellers but are not responsible for item condition, accuracy of listings, or outcomes of exchanges. All bids are binding. Use safe public locations for pickups.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          marginBottom: 10,
        }}
      >
        {icon}
        <Text style={{ fontWeight: "700", color: COLORS.ink, fontSize: 15 }}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}
