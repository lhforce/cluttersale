import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import {
  ChevronRight,
  Camera,
  User,
  Phone,
  MapPin,
  ShieldCheck,
  FileText,
  Check,
} from "lucide-react-native";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";
import { useSafeTop } from "@/lib/useSafeTop";
import { authClient } from "@/lib/auth/auth-client";
import { api } from "@/lib/api/api";
import { uploadFile } from "@/lib/upload";

type Step = "terms" | "name" | "address" | "phone" | "account" | "photo";
const STEPS: Step[] = ["terms", "name", "address", "phone", "account", "photo"];

const STEP_META: Record<Step, { icon: React.ReactNode; iconBg: string; title: string; subtitle: string }> = {
  terms: {
    icon: <FileText color="#fff" size={36} />,
    iconBg: COLORS.teal,
    title: "Quick terms — we keep it simple",
    subtitle: "Just a few ground rules so everyone stays safe and happy.",
  },
  name: {
    icon: <User color="#fff" size={36} />,
    iconBg: COLORS.orange,
    title: "What should we call you?",
    subtitle: "Your name builds local trust. First name + last initial shows on bids.",
  },
  address: {
    icon: <MapPin color="#fff" size={36} />,
    iconBg: COLORS.teal,
    title: "Where are you located?",
    subtitle: "We show listings near you. We never share your exact address.",
  },
  phone: {
    icon: <Phone color="#fff" size={36} />,
    iconBg: COLORS.orange,
    title: "Your phone number",
    subtitle: "Quick verification keeps the marketplace safe and scam-free.",
  },
  account: {
    icon: <ShieldCheck color="#fff" size={36} />,
    iconBg: COLORS.teal,
    title: "Create your account",
    subtitle: "Your email and password to sign in across devices.",
  },
  photo: {
    icon: <Camera color="#fff" size={36} />,
    iconBg: COLORS.orange,
    title: "Add a profile photo (optional)",
    subtitle: "No photo? No problem — we'll make a cute avatar from your initials.",
  },
};

export default function ProfileSetup() {
  const router = useRouter();
  const topPadding = useSafeTop();
  const completeOnboarding = useClutterStore((s) => s.completeOnboarding);
  const setUserName = useClutterStore((s) => s.setUserName);
  const setUserPhone = useClutterStore((s) => s.setUserPhone);
  const storeSetAddress = useClutterStore((s) => s.setAddress);
  const storeSetAvatar = useClutterStore((s) => s.setAvatar);
  const setProfileSetupComplete = useClutterStore((s) => s.setProfileSetupComplete);

  const [step, setStep] = useState(0);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [suggestions, setSuggestions] = useState<{ description: string; place_id: string }[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [avatarCdnUrl, setAvatarCdnUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentStep = STEPS[step];
  const meta = STEP_META[currentStep];

  const formatPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setAvatar(asset.uri);
      setAvatarCdnUrl(null);
      setIsUploadingAvatar(true);
      try {
        const uploaded = await uploadFile(
          asset.uri,
          asset.fileName ?? `avatar-${Date.now()}.jpg`,
          asset.mimeType ?? "image/jpeg"
        );
        setAvatarCdnUrl(uploaded.url);
      } catch {
        setError("Photo upload failed — you can still continue or try again.");
      } finally {
        setIsUploadingAvatar(false);
      }
    }
  };

  const advance = () => {
    setError(null);
    Haptics.selectionAsync();
    setStep((s) => s + 1);
  };

  const finish = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      // Try to sign up
      let signUpResult = await authClient.signUp.email({
        email: email.trim(),
        password,
        name: name.trim(),
      });

      // If account already exists, try signing in instead
      if (signUpResult.error) {
        const signInResult = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (signInResult.error) {
          setError(signInResult.error.message ?? "Account already exists. Check your password.");
          setStep(STEPS.indexOf("account"));
          return;
        }
      }

      // Save extra profile data to backend
      await api.put("/api/users/me", {
        phone,
        zipcode: address.split(",").pop()?.trim() ?? "",
        ...(avatarCdnUrl ? { image: avatarCdnUrl } : {}),
      }).catch(() => {});

      // Save to Zustand
      setUserName(name.trim());
      setUserPhone(phone);
      storeSetAddress(address.trim());
      if (avatarCdnUrl) storeSetAvatar(avatarCdnUrl);
      else if (avatar) storeSetAvatar(avatar);
      setProfileSetupComplete(true);
      completeOnboarding();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchSuggestions = useCallback((text: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (text.length < 3) { setSuggestions([]); return; }
    debounceRef.current = setTimeout(async () => {
      try {
        const key = process.env.EXPO_PUBLIC_GOOGLE_PLACES_KEY;
        const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(text)}&types=address&key=${key}`;
        const res = await fetch(url);
        const json = await res.json();
        setSuggestions(json.predictions ?? []);
      } catch {
        setSuggestions([]);
      }
    }, 350);
  }, []);

  const selectSuggestion = (description: string) => {
    setAddress(description);
    setSuggestions([]);
    Haptics.selectionAsync();
  };

  const handleContinue = () => {
    setError(null);

    if (currentStep === "terms") {
      if (!agreedToTerms) {
        setError("You must agree to the Terms & Conditions to continue.");
        return;
      }
      advance();
    } else if (currentStep === "name") {
      const parts = name.trim().split(/\s+/);
      if (parts.length < 2 || name.trim().length < 3) {
        setError("Please enter your first and last name.");
        return;
      }
      advance();
    } else if (currentStep === "address") {
      if (address.trim().length < 5) {
        setError("Please enter a valid address.");
        return;
      }
      setSuggestions([]);
      advance();
    } else if (currentStep === "phone") {
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 10) {
        setError("Please enter a valid 10-digit phone number.");
        return;
      }
      advance();
    } else if (currentStep === "account") {
      if (!email.trim() || !email.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      advance();
    } else if (currentStep === "photo") {
      finish();
    }
  };

  const isLastStep = currentStep === "photo";
  const buttonLabel = isLastStep
    ? "Start selling 🎉"
    : currentStep === "terms"
    ? "I Agree & Continue"
    : "Continue";
  const buttonColor: [string, string] =
    currentStep === "terms" || currentStep === "photo"
      ? [COLORS.orange, "#E65100"]
      : [COLORS.teal, COLORS.tealDark];

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["bottom"]}>
        {/* Progress bar */}
        <View style={{ paddingHorizontal: 24, paddingTop: topPadding + 16, paddingBottom: 4 }}>
          <View
            style={{
              height: 4,
              backgroundColor: COLORS.line,
              borderRadius: 2,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                height: 4,
                width: `${((step + 1) / STEPS.length) * 100}%`,
                backgroundColor: COLORS.teal,
                borderRadius: 2,
              }}
            />
          </View>
          <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 6 }}>
            Step {step + 1} of {STEPS.length}
          </Text>
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Icon + heading */}
          <View
            style={{
              width: 86,
              height: 86,
              borderRadius: 43,
              backgroundColor: `${meta.iconBg}18`,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 24,
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: meta.iconBg,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: meta.iconBg,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.3,
                shadowRadius: 12,
                elevation: 6,
              }}
            >
              {meta.icon}
            </View>
          </View>
          <Text
            style={{
              fontSize: 26,
              fontWeight: "900",
              color: COLORS.ink,
              marginBottom: 8,
              lineHeight: 32,
              letterSpacing: -0.5,
            }}
          >
            {meta.title}
          </Text>
          <Text
            style={{
              fontSize: 15,
              color: COLORS.inkSoft,
              marginBottom: 28,
              lineHeight: 23,
            }}
          >
            {meta.subtitle}
          </Text>

          {/* Step-specific inputs */}
          {currentStep === "terms" && (
            <View style={{ gap: 16 }}>
              <ScrollView
                style={{
                  backgroundColor: "#fff",
                  borderWidth: 1,
                  borderColor: COLORS.line,
                  borderRadius: 14,
                  maxHeight: 300,
                }}
                contentContainerStyle={{ padding: 16 }}
                nestedScrollEnabled
              >
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 8 }}>
                  clutter.sale Terms of Service
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  Last updated: January 1, 2025
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  1. Acceptance of Terms
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  By using clutter.sale, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our platform.
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  2. Peer-to-Peer Marketplace
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  clutter.sale connects buyers and sellers but is not a party to any transaction. We are not responsible for the quality, safety, or legality of items listed, the accuracy of listings, or the ability of sellers to sell or buyers to pay.
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  3. Binding Bids
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  All bids placed on clutter.sale are legally binding. By placing a bid, you commit to purchasing the item at that price if you are the winning bidder. Failure to complete a transaction may result in account suspension.
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  4. Safe Pickups
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  We strongly recommend conducting pickups in safe, public locations. clutter.sale is not responsible for any incidents that occur during item exchanges. Users assume all risk associated with in-person meetups.
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  5. Escrow & Payments
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  Payments are held in escrow until both parties confirm pickup completion. clutter.sale charges a 10% platform fee on completed transactions. Funds are released to sellers within 1–3 business days after confirmation.
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  6. Prohibited Items
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  You may not list illegal items, weapons, counterfeit goods, hazardous materials, or any items prohibited by applicable law. Violations will result in immediate account termination and may be reported to law enforcement.
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  7. Privacy
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                  Your use of clutter.sale is subject to our Privacy Policy. We collect and use your information as described therein, including your name, phone number, and address for verification and transaction purposes.
                </Text>
                <Text style={{ color: COLORS.ink, fontSize: 13, lineHeight: 20, fontWeight: "700", marginBottom: 4 }}>
                  8. Limitation of Liability
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: 13, lineHeight: 20, marginBottom: 4 }}>
                  To the fullest extent permitted by law, clutter.sale shall not be liable for any indirect, incidental, or consequential damages arising from your use of the platform.
                </Text>
              </ScrollView>

              <Pressable
                testID="terms-checkbox"
                onPress={() => setAgreedToTerms((v) => !v)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 16,
                  backgroundColor: agreedToTerms ? `${COLORS.orange}10` : "#fff",
                  borderWidth: 1.5,
                  borderColor: agreedToTerms ? COLORS.orange : COLORS.line,
                  borderRadius: 16,
                }}
              >
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderColor: agreedToTerms ? COLORS.orange : COLORS.line,
                    backgroundColor: agreedToTerms ? COLORS.orange : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {agreedToTerms ? <Check color="#fff" size={14} strokeWidth={3} /> : null}
                </View>
                <Text style={{ flex: 1, fontSize: 15, color: COLORS.ink, lineHeight: 22 }}>
                  I have read and agree to the{" "}
                  <Text style={{ fontWeight: "800", color: COLORS.orange }}>Terms & Conditions</Text>
                </Text>
              </Pressable>
            </View>
          )}

          {currentStep === "name" && (
            <TextInput
              testID="name-input"
              value={name}
              onChangeText={setName}
              placeholder="Jane Smith"
              placeholderTextColor={COLORS.muted}
              autoCapitalize="words"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleContinue}
              style={inputStyle}
            />
          )}

          {currentStep === "address" && (
            <View>
              <TextInput
                testID="address-input"
                value={address}
                onChangeText={(t) => { setAddress(t); fetchSuggestions(t); }}
                placeholder="Start typing your address…"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="words"
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleContinue}
                style={inputStyle}
              />
              {suggestions.length > 0 && (
                <View
                  style={{
                    marginTop: 4,
                    backgroundColor: "#fff",
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: COLORS.line,
                    overflow: "hidden",
                    elevation: 4,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.08,
                    shadowRadius: 8,
                  }}
                >
                  {suggestions.map((s, i) => (
                    <Pressable
                      key={s.place_id}
                      testID={`suggestion-${i}`}
                      onPress={() => selectSuggestion(s.description)}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        paddingHorizontal: 14,
                        paddingVertical: 13,
                        backgroundColor: pressed ? COLORS.bg : "#fff",
                        borderTopWidth: i > 0 ? 1 : 0,
                        borderTopColor: COLORS.line,
                      })}
                    >
                      <MapPin color={COLORS.muted} size={14} />
                      <Text
                        numberOfLines={2}
                        style={{ flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 19 }}
                      >
                        {s.description}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}

          {currentStep === "phone" && (
            <TextInput
              testID="phone-input"
              value={phone}
              onChangeText={(t) => setPhone(formatPhone(t))}
              placeholder="(555) 000-0000"
              placeholderTextColor={COLORS.muted}
              keyboardType="phone-pad"
              autoFocus
              style={inputStyle}
            />
          )}

          {currentStep === "account" && (
            <View style={{ gap: 12 }}>
              <TextInput
                testID="email-input"
                value={email}
                onChangeText={setEmail}
                placeholder="your@email.com"
                placeholderTextColor={COLORS.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoFocus
                style={inputStyle}
              />
              <TextInput
                testID="password-input"
                value={password}
                onChangeText={setPassword}
                placeholder="Password (min 8 characters)"
                placeholderTextColor={COLORS.muted}
                secureTextEntry
                style={inputStyle}
              />
            </View>
          )}

          {currentStep === "photo" && (
            <View style={{ gap: 20, alignItems: "center" }}>
              <Pressable
                testID="pick-photo-button"
                onPress={pickPhoto}
                style={{
                  width: 140,
                  height: 140,
                  borderRadius: 70,
                  overflow: "hidden",
                  backgroundColor: avatar ? "transparent" : `${COLORS.orange}14`,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: avatar ? 3 : 2,
                  borderColor: avatar ? COLORS.orange : COLORS.line,
                  borderStyle: avatar ? "solid" : "dashed",
                  shadowColor: avatar ? COLORS.orange : "transparent",
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.25,
                  shadowRadius: 12,
                  elevation: avatar ? 6 : 0,
                }}
              >
                {avatar ? (
                  <View style={{ width: 140, height: 140, borderRadius: 70, overflow: "hidden" }}>
                    <Image
                      source={{ uri: avatar }}
                      style={{ width: 140, height: 140, borderRadius: 70 }}
                    />
                    {isUploadingAvatar ? (
                      <View
                        style={{
                          position: "absolute",
                          inset: 0,
                          backgroundColor: "rgba(0,0,0,0.45)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <ActivityIndicator color="#fff" />
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <View style={{ alignItems: "center", gap: 8 }}>
                    <Camera color={COLORS.orange} size={40} />
                    <Text style={{ color: COLORS.orange, fontSize: 13, fontWeight: "700" }}>
                      Tap to add
                    </Text>
                  </View>
                )}
              </Pressable>

              {!avatar && (
                <View
                  style={{
                    backgroundColor: `${COLORS.orange}10`,
                    borderRadius: 14,
                    padding: 16,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: `${COLORS.orange}20`,
                  }}
                >
                  <Text style={{ color: COLORS.inkSoft, fontSize: 14, textAlign: "center", lineHeight: 21 }}>
                    No photo? No problem — we'll generate a cute avatar from your initials automatically. 👋
                  </Text>
                </View>
              )}
            </View>
          )}

          {error ? (
            <Text
              testID="setup-error"
              style={{ color: "#ef4444", fontSize: 13, marginTop: 10, fontWeight: "600" }}
            >
              {error}
            </Text>
          ) : null}
        </ScrollView>
        </KeyboardAvoidingView>

        {/* Bottom button */}
        <View style={{ paddingHorizontal: 24, paddingBottom: 16, gap: 10 }}>
          <Pressable
            onPress={handleContinue}
            testID="setup-continue-button"
            disabled={isSubmitting || isUploadingAvatar}
          >
            <LinearGradient
              colors={buttonColor}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                height: 58,
                borderRadius: 29,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                shadowColor: buttonColor[0],
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: isSubmitting ? 0.1 : 0.28,
                shadowRadius: 12,
                elevation: 6,
                opacity: isSubmitting ? 0.7 : 1,
              }}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>
                    {buttonLabel}
                  </Text>
                  <ChevronRight color="#fff" size={22} />
                </>
              )}
            </LinearGradient>
          </Pressable>

          {currentStep === "photo" && (
            <Pressable onPress={() => finish()} testID="skip-photo-button" style={{ alignItems: "center", paddingVertical: 8 }} disabled={isSubmitting}>
              <Text style={{ color: COLORS.muted, fontSize: 15, fontWeight: "600" }}>
                Skip for now
              </Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const inputStyle = {
  backgroundColor: "#fff",
  borderWidth: 1,
  borderColor: COLORS.line,
  borderRadius: 14,
  paddingHorizontal: 16,
  paddingVertical: 14,
  fontSize: 16,
  color: COLORS.ink,
};
