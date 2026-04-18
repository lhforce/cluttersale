import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import {
  Plus,
  Tag,
  X,
  Trash2,
  ChevronLeft,
  Zap,
  Percent,
  DollarSign,
} from "lucide-react-native";
import { router } from "expo-router";
import { adminApi } from "@/lib/api/admin-api";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discountType: "percentage" | "free_sales" | "fixed_amount";
  discountValue: number;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

interface CouponsResponse {
  coupons: Coupon[];
}

type DiscountType = "percentage" | "free_sales" | "fixed_amount";

const DISCOUNT_TYPES: Array<{
  value: DiscountType;
  label: string;
  icon: React.ComponentType<{ color: string; size: number }>;
  color: string;
}> = [
  { value: "percentage", label: "% Off", icon: Percent, color: "#00BFA5" },
  { value: "free_sales", label: "Free Sales", icon: Zap, color: "#F6D860" },
  { value: "fixed_amount", label: "$ Fixed", icon: DollarSign, color: "#A78BFA" },
];

function generateCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from(
    { length: 8 },
    () => chars[Math.floor(Math.random() * chars.length)]
  ).join("");
}

interface FormState {
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: string;
  usageLimit: string;
  isActive: boolean;
}

export default function CouponsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  const [form, setForm] = useState<FormState>({
    code: "",
    description: "",
    discountType: "percentage",
    discountValue: "",
    usageLimit: "",
    isActive: true,
  });

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: () => adminApi.get<CouponsResponse>("/api/admin/coupons"),
  });

  const createCoupon = useMutation({
    mutationFn: (body: object) => adminApi.post("/api/admin/coupons", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
      setShowModal(false);
      resetForm();
    },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  const updateCoupon = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) =>
      adminApi.put(`/api/admin/coupons/${id}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      setShowModal(false);
      setEditingCoupon(null);
      resetForm();
    },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  const deleteCoupon = useMutation({
    mutationFn: (id: string) => adminApi.delete(`/api/admin/coupons/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kpis"] });
    },
  });

  const resetForm = () => {
    setForm({
      code: "",
      description: "",
      discountType: "percentage",
      discountValue: "",
      usageLimit: "",
      isActive: true,
    });
  };

  const openCreate = () => {
    setEditingCoupon(null);
    resetForm();
    setShowModal(true);
  };

  const openEdit = (c: Coupon) => {
    setEditingCoupon(c);
    setForm({
      code: c.code,
      description: c.description ?? "",
      discountType: c.discountType,
      discountValue: String(c.discountValue),
      usageLimit: c.usageLimit ? String(c.usageLimit) : "",
      isActive: c.isActive,
    });
    setShowModal(true);
  };

  const handleSubmit = () => {
    if (!form.code || !form.discountValue) {
      Alert.alert("Error", "Code and discount value are required");
      return;
    }
    const body = {
      code: form.code.toUpperCase(),
      description: form.description || undefined,
      discountType: form.discountType,
      discountValue: parseFloat(form.discountValue),
      usageLimit: form.usageLimit ? parseInt(form.usageLimit, 10) : null,
      isActive: form.isActive,
    };
    if (editingCoupon) {
      updateCoupon.mutate({ id: editingCoupon.id, body });
    } else {
      createCoupon.mutate(body);
    }
  };

  const getTypeInfo = (type: DiscountType) =>
    DISCOUNT_TYPES.find((t) => t.value === type) ?? DISCOUNT_TYPES[0];

  const formatValue = (c: Coupon) => {
    if (c.discountType === "percentage") return `${c.discountValue}% off`;
    if (c.discountType === "free_sales") return `${c.discountValue} free sales`;
    return `$${c.discountValue} off`;
  };

  return (
    <LinearGradient colors={["#0D1117", "#0D1F2D"]} style={{ flex: 1 }}>
      <StatusBar style="light" />

      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 20,
          paddingBottom: 16,
        }}
      >
        <View
          style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
        >
          <TouchableOpacity onPress={() => router.back()} testID="coupons-back-button">
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#fff" }}>
            Coupon Codes
          </Text>
          <TouchableOpacity
            onPress={openCreate}
            testID="create-coupon-button"
            style={{
              marginLeft: "auto",
              backgroundColor: "#00BFA5",
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Plus color="#fff" size={16} />
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
              New
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* List */}
      <ScrollView
        style={{ flex: 1, paddingHorizontal: 16 }}
        testID="coupons-list"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor="#00BFA5"
          />
        }
      >
        {isLoading ? (
          <ActivityIndicator
            color="#00BFA5"
            style={{ marginTop: 40 }}
            testID="coupons-loading"
          />
        ) : (data?.coupons?.length ?? 0) === 0 ? (
          <View style={{ alignItems: "center", marginTop: 80 }}>
            <Tag color="#4A5568" size={48} />
            <Text style={{ color: "#4A5568", marginTop: 16, fontSize: 16 }}>
              No coupons yet
            </Text>
            <TouchableOpacity
              onPress={openCreate}
              style={{
                marginTop: 20,
                backgroundColor: "#00BFA5",
                paddingHorizontal: 24,
                paddingVertical: 12,
                borderRadius: 12,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>
                Create First Coupon
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          data!.coupons.map((coupon: Coupon) => {
            const typeInfo = getTypeInfo(coupon.discountType);
            return (
              <TouchableOpacity
                key={coupon.id}
                onPress={() => openEdit(coupon)}
                style={{
                  backgroundColor: "rgba(255,255,255,0.05)",
                  borderRadius: 14,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                  marginBottom: 10,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <View
                    style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
                  >
                    <View
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        backgroundColor: "rgba(0,191,165,0.15)",
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: "rgba(0,191,165,0.3)",
                      }}
                    >
                      <Text
                        style={{
                          color: "#00BFA5",
                          fontWeight: "800",
                          fontSize: 15,
                          letterSpacing: 1,
                        }}
                      >
                        {coupon.code}
                      </Text>
                    </View>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        backgroundColor: `${typeInfo.color}20`,
                        borderRadius: 6,
                      }}
                    >
                      <Text
                        style={{
                          color: typeInfo.color,
                          fontSize: 11,
                          fontWeight: "700",
                        }}
                      >
                        {typeInfo.label}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                  >
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 6,
                        backgroundColor: coupon.isActive
                          ? "rgba(0,191,165,0.2)"
                          : "rgba(107,114,128,0.2)",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: coupon.isActive ? "#00BFA5" : "#6B7280",
                        }}
                      >
                        {coupon.isActive ? "ACTIVE" : "OFF"}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() =>
                        Alert.alert(
                          "Delete Coupon",
                          `Delete ${coupon.code}?`,
                          [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: () => deleteCoupon.mutate(coupon.id),
                            },
                          ]
                        )
                      }
                    >
                      <Trash2 color="#EF4444" size={18} />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text
                  style={{
                    color: "#fff",
                    fontSize: 18,
                    fontWeight: "800",
                    marginTop: 10,
                  }}
                >
                  {formatValue(coupon)}
                </Text>
                {coupon.description ? (
                  <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 4 }}>
                    {coupon.description}
                  </Text>
                ) : null}

                <View style={{ flexDirection: "row", gap: 16, marginTop: 10 }}>
                  <Text style={{ color: "#4A5568", fontSize: 12 }}>
                    Used: {coupon.usedCount}
                    {coupon.usageLimit ? `/${coupon.usageLimit}` : ""}
                  </Text>
                  {coupon.expiresAt ? (
                    <Text style={{ color: "#4A5568", fontSize: 12 }}>
                      Expires:{" "}
                      {new Date(coupon.expiresAt).toLocaleDateString()}
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Create/Edit Modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: "#161B22",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
              maxHeight: "90%",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 20,
              }}
            >
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>
                {editingCoupon ? "Edit Coupon" : "Create Coupon"}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <X color="#6B7280" size={22} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Code */}
              <Text
                style={{
                  color: "#6B7280",
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1,
                  marginBottom: 6,
                }}
              >
                COUPON CODE
              </Text>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
                <TextInput
                  value={form.code}
                  onChangeText={(v) =>
                    setForm((f) => ({ ...f, code: v.toUpperCase() }))
                  }
                  placeholder="e.g. SAVE50"
                  placeholderTextColor="#4A5568"
                  autoCapitalize="characters"
                  testID="coupon-code-input"
                  style={{
                    flex: 1,
                    backgroundColor: "rgba(255,255,255,0.08)",
                    borderRadius: 10,
                    padding: 12,
                    color: "#fff",
                    fontSize: 15,
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.12)",
                    letterSpacing: 2,
                  }}
                />
                <TouchableOpacity
                  onPress={() =>
                    setForm((f) => ({ ...f, code: generateCode() }))
                  }
                  style={{
                    backgroundColor: "rgba(0,191,165,0.2)",
                    borderRadius: 10,
                    padding: 12,
                    borderWidth: 1,
                    borderColor: "rgba(0,191,165,0.3)",
                  }}
                >
                  <Text
                    style={{ color: "#00BFA5", fontWeight: "700", fontSize: 13 }}
                  >
                    Auto
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Description */}
              <Text
                style={{
                  color: "#6B7280",
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1,
                  marginBottom: 6,
                }}
              >
                DESCRIPTION (OPTIONAL)
              </Text>
              <TextInput
                value={form.description}
                onChangeText={(v) =>
                  setForm((f) => ({ ...f, description: v }))
                }
                placeholder="e.g. Summer sale discount"
                placeholderTextColor="#4A5568"
                style={{
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  padding: 12,
                  color: "#fff",
                  fontSize: 14,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.12)",
                  marginBottom: 16,
                }}
              />

              {/* Discount Type */}
              <Text
                style={{
                  color: "#6B7280",
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1,
                  marginBottom: 10,
                }}
              >
                DISCOUNT TYPE
              </Text>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
                {DISCOUNT_TYPES.map(({ value, label, icon: Icon, color }) => (
                  <TouchableOpacity
                    key={value}
                    onPress={() =>
                      setForm((f) => ({ ...f, discountType: value }))
                    }
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderRadius: 12,
                      alignItems: "center",
                      backgroundColor:
                        form.discountType === value
                          ? `${color}25`
                          : "rgba(255,255,255,0.06)",
                      borderWidth: 1.5,
                      borderColor:
                        form.discountType === value
                          ? color
                          : "rgba(255,255,255,0.1)",
                    }}
                  >
                    <Icon
                      color={form.discountType === value ? color : "#6B7280"}
                      size={20}
                    />
                    <Text
                      style={{
                        color:
                          form.discountType === value ? color : "#6B7280",
                        fontSize: 11,
                        fontWeight: "700",
                        marginTop: 4,
                      }}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Value */}
              <Text
                style={{
                  color: "#6B7280",
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1,
                  marginBottom: 6,
                }}
              >
                {form.discountType === "percentage"
                  ? "PERCENTAGE (%)"
                  : form.discountType === "free_sales"
                  ? "NUMBER OF FREE SALES"
                  : "AMOUNT ($)"}
              </Text>
              <TextInput
                value={form.discountValue}
                onChangeText={(v) =>
                  setForm((f) => ({ ...f, discountValue: v }))
                }
                placeholder={
                  form.discountType === "percentage"
                    ? "e.g. 50"
                    : form.discountType === "free_sales"
                    ? "e.g. 5"
                    : "e.g. 10"
                }
                placeholderTextColor="#4A5568"
                keyboardType="numeric"
                testID="coupon-value-input"
                style={{
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  padding: 12,
                  color: "#fff",
                  fontSize: 16,
                  fontWeight: "700",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.12)",
                  marginBottom: 16,
                }}
              />

              {/* Usage Limit */}
              <Text
                style={{
                  color: "#6B7280",
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1,
                  marginBottom: 6,
                }}
              >
                USAGE LIMIT (LEAVE BLANK FOR UNLIMITED)
              </Text>
              <TextInput
                value={form.usageLimit}
                onChangeText={(v) =>
                  setForm((f) => ({ ...f, usageLimit: v }))
                }
                placeholder="e.g. 100 (or blank for unlimited)"
                placeholderTextColor="#4A5568"
                keyboardType="numeric"
                style={{
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  padding: 12,
                  color: "#fff",
                  fontSize: 14,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.12)",
                  marginBottom: 16,
                }}
              />

              {/* Active Toggle */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 24,
                }}
              >
                <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>
                  Active
                </Text>
                <Switch
                  value={form.isActive}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, isActive: v }))
                  }
                  trackColor={{ false: "#374151", true: "#00BFA5" }}
                  thumbColor="#fff"
                  testID="coupon-active-switch"
                />
              </View>

              {/* Submit */}
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={createCoupon.isPending || updateCoupon.isPending}
                testID="coupon-submit-button"
                style={{
                  backgroundColor: "#00BFA5",
                  borderRadius: 14,
                  padding: 16,
                  alignItems: "center",
                }}
              >
                {createCoupon.isPending || updateCoupon.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text
                    style={{ color: "#fff", fontWeight: "800", fontSize: 16 }}
                  >
                    {editingCoupon ? "Save Changes" : "Create Coupon"}
                  </Text>
                )}
              </TouchableOpacity>
              <View style={{ height: 20 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}
