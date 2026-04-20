import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import {
  Camera,
  X,
  ImagePlus,
  ChevronRight,
  Home as HomeIcon,
  Store,
  ShieldCheck,
  Sparkles,
} from "lucide-react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeTop } from "@/lib/useSafeTop";
import { COLORS } from "@/lib/theme";
import type { Condition, PickupType, Category } from "@/lib/types";
import { useClutterStore } from "@/lib/state/clutter-store";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import { authClient } from "@/lib/auth/auth-client";
import { uploadFile } from "@/lib/upload";

const CONDITIONS: { key: Condition; label: string }[] = [
  { key: "new", label: "Like new" },
  { key: "good", label: "Good" },
  { key: "used", label: "Used" },
  { key: "fair", label: "Rough" },
];

const PICKUPS: {
  key: PickupType;
  label: string;
  sub: string;
  icon: any;
  color: string;
}[] = [
  {
    key: "porch",
    label: "Porch / Curb",
    sub: "Leave it at your home",
    icon: HomeIcon,
    color: "#3A6FB3",
  },
  {
    key: "store",
    label: "Store Drop-off",
    sub: "Walmart, Sheetz, etc.",
    icon: Store,
    color: COLORS.teal,
  },
  {
    key: "publicSpot",
    label: "Safe Public Spot",
    sub: "Police lot, library",
    icon: ShieldCheck,
    color: COLORS.orange,
  },
];

const CATS: { key: Category; label: string; emoji: string }[] = [
  { key: "furniture", label: "Furniture", emoji: "🛋️" },
  { key: "electronics", label: "Electronics", emoji: "📺" },
  { key: "clothes", label: "Clothes", emoji: "👕" },
  { key: "tools", label: "Tools", emoji: "🔧" },
  { key: "kitchen", label: "Kitchen", emoji: "🍳" },
  { key: "sports", label: "Sports", emoji: "🚴" },
  { key: "toys", label: "Toys", emoji: "🧸" },
  { key: "books", label: "Books", emoji: "📚" },
  { key: "other", label: "Other", emoji: "📦" },
];

export default function PostScreen() {
  const router = useRouter();
  const me = useClutterStore((s) => s.user);
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();

  // Each entry: { previewUri, cdnUrl | null (uploading), failed }
  type PhotoEntry = { previewUri: string; cdnUrl: string | null; failed: boolean };
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [condition, setCondition] = useState<Condition>("good");
  const [minBid, setMinBid] = useState("5");
  const [pickup, setPickup] = useState<PickupType>("porch");
  const [category, setCategory] = useState<Category>("other");
  const [duration, setDuration] = useState<24 | 48>(48);
  const [permError, setPermError] = useState<string | null>(null);

  const uploadingCount = photos.filter((p) => p.cdnUrl === null && !p.failed).length;
  const cdnUrls = photos.filter((p) => p.cdnUrl !== null).map((p) => p.cdnUrl as string);
  const canPublish = cdnUrls.length >= 1 && title.trim().length > 2 && uploadingCount === 0;

  const { mutate: createListing, isPending: isPublishing } = useMutation({
    mutationFn: (payload: any) =>
      api.post<{ listing: { id: string } }>("/api/listings", payload),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["my-listings"] });
      setPhotos([]);
      setTitle("");
      setDescription("");
      setMinBid("5");
      router.push(`/listing/${result.listing.id}` as any);
    },
    onError: (e: any) => {
      setPermError(e?.message ?? "Failed to publish. Please try again.");
    },
  });

  const startUpload = (asset: ImagePicker.ImagePickerAsset) => {
    const previewUri = asset.uri;
    const filename = asset.fileName ?? `photo-${Date.now()}.jpg`;
    const entry: PhotoEntry = { previewUri, cdnUrl: null, failed: false };
    setPhotos((prev) => [...prev, entry].slice(0, 5));
    ImageManipulator.manipulateAsync(
      previewUri,
      [{ resize: { width: 1200 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
    )
      .then((compressed) =>
        uploadFile(compressed.uri, filename, "image/jpeg")
      )
      .then((result) => {
        setPhotos((prev) =>
          prev.map((p) =>
            p.previewUri === previewUri ? { ...p, cdnUrl: result.url } : p
          )
        );
      })
      .catch(() => {
        setPhotos((prev) =>
          prev.map((p) =>
            p.previewUri === previewUri ? { ...p, failed: true } : p
          )
        );
        setPermError("Upload failed — tap X to remove and try again.");
      });
  };

  const pickImages = async () => {
    Haptics.selectionAsync();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setPermError("Gallery access needed — enable it in your device Settings.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 5 - photos.length,
      quality: 0.7,
    });
    if (!res.canceled) {
      res.assets.forEach((asset) => startUpload(asset));
    }
  };

  const takePhoto = async () => {
    Haptics.selectionAsync();
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setPermError("Camera access needed — enable it in your device Settings.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!res.canceled) {
      startUpload(res.assets[0]);
    }
  };

  const removePhoto = (i: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== i));
  };

  const publish = () => {
    if (!canPublish) return;
    if (!session) {
      setPermError("You need to be signed in to post a listing.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    createListing({
      title: title.trim(),
      description: description.trim(),
      photos: cdnUrls,
      condition,
      category,
      pickupType: pickup,
      pickupAddress: `${me.address ?? ""} (${me.zipcode ?? ""})`.trim(),
      lat: 0,
      lng: 0,
      minBid: parseFloat(minBid) || 1,
      duration,
    });
  };

  const topPadding = useSafeTop();

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <LinearGradient
        colors={[COLORS.orange, "#E55A00"]}
        style={{ paddingBottom: 16, paddingTop: topPadding }}
      >
          <View className="px-5 pt-2 pb-2">
            <Text
              style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 }}
            >
              POST NEW ITEM
            </Text>
            <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", marginTop: 2 }}>
              Garage pile → quick cash
            </Text>
          </View>
      </LinearGradient>

      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 180 }}
        bottomOffset={80}
      >
        {permError ? (
          <Pressable
            onPress={() => setPermError(null)}
            style={{
              backgroundColor: "#FFEBEE",
              borderRadius: 12,
              padding: 12,
              marginBottom: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 16 }}>⚠️</Text>
            <Text style={{ color: "#C62828", fontSize: 13, flex: 1, fontWeight: "600" }}>
              {permError}
            </Text>
            <Text style={{ color: "#C62828", fontWeight: "700" }}>✕</Text>
          </Pressable>
        ) : null}
        <Section title="Photos" hint={`${photos.length}/5 — at least 1 required`}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
          >
            {photos.map((photo, i) => (
              <View key={i} style={{ position: "relative" }}>
                <Image
                  source={{ uri: photo.previewUri }}
                  style={{ width: 100, height: 100, borderRadius: 14 }}
                  contentFit="cover"
                />
                {photo.cdnUrl === null && !photo.failed ? (
                  <View
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: 14,
                      backgroundColor: "rgba(0,0,0,0.45)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ActivityIndicator color="#fff" size="small" />
                  </View>
                ) : null}
                {photo.failed ? (
                  <View
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: 14,
                      backgroundColor: "rgba(198,40,40,0.65)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: "#fff", fontSize: 10, fontWeight: "700" }}>
                      Failed
                    </Text>
                  </View>
                ) : null}
                <Pressable
                  onPress={() => removePhoto(i)}
                  style={{
                    position: "absolute",
                    top: -6,
                    right: -6,
                    backgroundColor: COLORS.ink,
                    borderRadius: 999,
                    padding: 4,
                  }}
                >
                  <X color="#fff" size={14} />
                </Pressable>
              </View>
            ))}
            {photos.length < 5 ? (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Pressable
                  testID="add-photo-camera"
                  onPress={takePhoto}
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: 14,
                    backgroundColor: COLORS.tealLight,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 4,
                  }}
                >
                  <Camera color={COLORS.tealDark} size={24} />
                  <Text style={{ color: COLORS.tealDark, fontSize: 11, fontWeight: "700" }}>
                    Snap
                  </Text>
                </Pressable>
                <Pressable
                  testID="add-photo-gallery"
                  onPress={pickImages}
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: COLORS.line,
                    borderStyle: "dashed",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 4,
                  }}
                >
                  <ImagePlus color={COLORS.muted} size={24} />
                  <Text style={{ color: COLORS.muted, fontSize: 11, fontWeight: "700" }}>
                    Gallery
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        </Section>

        <Section title="What is it?">
          <TextInput
            testID="post-title"
            placeholder="e.g. IKEA coffee table"
            placeholderTextColor={COLORS.muted}
            value={title}
            onChangeText={setTitle}
            style={inputStyle}
          />
          <TextInput
            testID="post-description"
            placeholder="Quick description — condition, quirks, etc."
            placeholderTextColor={COLORS.muted}
            value={description}
            onChangeText={setDescription}
            multiline
            style={[inputStyle, { height: 80, textAlignVertical: "top", paddingTop: 14 }]}
          />
        </Section>

        <Section title="Condition">
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {CONDITIONS.map((c) => {
              const active = condition === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setCondition(c.key)}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 12,
                    backgroundColor: active ? COLORS.ink : "#fff",
                    borderWidth: 1,
                    borderColor: active ? COLORS.ink : COLORS.line,
                  }}
                >
                  <Text
                    style={{
                      color: active ? "#fff" : COLORS.inkSoft,
                      fontWeight: "700",
                    }}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Category">
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {CATS.map((c) => {
              const active = category === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setCategory(c.key)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 12,
                    backgroundColor: active ? COLORS.tealLight : "#fff",
                    borderWidth: 1,
                    borderColor: active ? COLORS.teal : COLORS.line,
                    flexDirection: "row",
                    gap: 6,
                  }}
                >
                  <Text>{c.emoji}</Text>
                  <Text
                    style={{
                      color: active ? COLORS.tealDark : COLORS.inkSoft,
                      fontWeight: "700",
                    }}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Minimum bid">
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "#fff",
              borderRadius: 14,
              borderWidth: 1,
              borderColor: COLORS.line,
              paddingHorizontal: 16,
              height: 56,
            }}
          >
            <Text style={{ fontSize: 24, fontWeight: "700", color: COLORS.muted }}>
              $
            </Text>
            <TextInput
              testID="post-min-bid"
              value={minBid}
              onChangeText={(t) => setMinBid(t.replace(/[^0-9.]/g, ""))}
              keyboardType="decimal-pad"
              style={{
                flex: 1,
                fontSize: 24,
                fontWeight: "700",
                color: COLORS.ink,
                marginLeft: 6,
              }}
            />
            <Text style={{ color: COLORS.muted, fontSize: 13 }}>
              most folks start at $5–$15
            </Text>
          </View>
        </Section>

        <Section title="Pickup type">
          <View style={{ gap: 8 }}>
            {PICKUPS.map((p) => {
              const Icon = p.icon;
              const active = pickup === p.key;
              return (
                <Pressable
                  key={p.key}
                  onPress={() => setPickup(p.key)}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: "#fff",
                    borderWidth: 2,
                    borderColor: active ? p.color : COLORS.line,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      backgroundColor: `${p.color}20`,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon color={p.color} size={20} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", color: COLORS.ink }}>
                      {p.label}
                    </Text>
                    <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                      {p.sub}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      borderWidth: 2,
                      borderColor: active ? p.color : COLORS.line,
                      backgroundColor: active ? p.color : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {active ? (
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: "#fff",
                        }}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Auction length">
          <View className="flex-row" style={{ gap: 10 }}>
            {[24, 48].map((d) => {
              const active = duration === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setDuration(d as 24 | 48)}
                  style={{
                    flex: 1,
                    paddingVertical: 14,
                    borderRadius: 14,
                    backgroundColor: active ? COLORS.ink : "#fff",
                    borderWidth: 1,
                    borderColor: active ? COLORS.ink : COLORS.line,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: active ? "#fff" : COLORS.ink,
                      fontWeight: "800",
                      fontSize: 17,
                    }}
                  >
                    {d}h
                  </Text>
                  <Text
                    style={{
                      color: active ? "rgba(255,255,255,0.8)" : COLORS.muted,
                      fontSize: 12,
                    }}
                  >
                    {d === 24 ? "Quick flip" : "Default"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <View
          style={{
            backgroundColor: COLORS.tealLight,
            borderRadius: 14,
            padding: 14,
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 10,
            marginTop: 8,
          }}
        >
          <Sparkles color={COLORS.tealDark} size={18} />
          <Text style={{ color: COLORS.tealDark, flex: 1, fontSize: 13, lineHeight: 19 }}>
            First 60 minutes are bids-only — no instant purchase. Keeps it fair.
          </Text>
        </View>
      </KeyboardAwareScrollView>

      <View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: "#fff",
          borderTopWidth: 1,
          borderTopColor: COLORS.line,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 100,
        }}
      >
        <Pressable
          testID="publish-button"
          disabled={!canPublish || isPublishing}
          onPress={publish}
          style={{ opacity: canPublish && !isPublishing ? 1 : 0.5 }}
        >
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
              gap: 6,
            }}
          >
            {isPublishing ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
                  Publish auction
                </Text>
                <ChevronRight color="#fff" size={22} />
              </>
            )}
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginBottom: 20 }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-end",
          marginBottom: 10,
        }}
      >
        <Text style={{ fontSize: 15, fontWeight: "800", color: COLORS.ink }}>
          {title}
        </Text>
        {hint ? (
          <Text style={{ fontSize: 12, color: COLORS.muted, fontWeight: "600" }}>
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const inputStyle = {
  backgroundColor: "#fff",
  borderRadius: 14,
  borderWidth: 1,
  borderColor: COLORS.line,
  paddingHorizontal: 16,
  paddingVertical: 14,
  fontSize: 16,
  color: COLORS.ink,
  marginBottom: 10,
} as const;
