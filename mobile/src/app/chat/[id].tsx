import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  TextInput,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { ArrowLeft, Send, ShieldCheck } from "lucide-react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { COLORS } from "@/lib/theme";
import { useClutterStore } from "@/lib/state/clutter-store";
import { timeAgo } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";

const QUICK_REPLIES = [
  "Is it still available?",
  "When can I pick up?",
  "Can you do public meetup?",
  "I'll be there at noon",
];

const AUTO_REPLIES = [
  "Yes, still available! What time works for you?",
  "I'm free tomorrow morning or afternoon.",
  "Sure, I can meet at the library parking lot.",
  "See you then! I'll be in a grey Honda.",
];

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const listings = useClutterStore((s) => s.listings);
  const me = useClutterStore((s) => s.user);
  const chats = useClutterStore((s) => s.chats);
  const sendMessage = useClutterStore((s) => s.sendMessage);
  const receiveMessage = useClutterStore((s) => s.receiveMessage);

  const [text, setText] = useState("");
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const listing = listings.find((l) => l.id === id);
  const messages = chats.filter((m) => m.listingId === id);
  const isSeller = listing?.sellerId === me.id;
  const otherName = isSeller
    ? listing?.bids[0]?.bidderName ?? "Buyer"
    : listing?.sellerName ?? "Seller";

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(
        () => listRef.current?.scrollToEnd({ animated: true }),
        100
      );
    }
  }, [messages.length]);

  const send = (msg?: string) => {
    const content = (msg ?? text).trim();
    if (!content) return;
    Haptics.selectionAsync();
    sendMessage(id, content);
    setText("");
    const replyIdx = Math.floor(Math.random() * AUTO_REPLIES.length);
    setTimeout(() => {
      receiveMessage(id, AUTO_REPLIES[replyIdx]);
    }, 1200 + Math.random() * 800);
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      {/* Header */}
      <SafeAreaView
        edges={["top"]}
        style={{
          backgroundColor: "#fff",
          borderBottomWidth: 1,
          borderBottomColor: COLORS.line,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 12,
            gap: 12,
          }}
        >
          <Pressable
            onPress={() => router.back()}
            testID="chat-back"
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
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: COLORS.tealLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontWeight: "800", color: COLORS.tealDark, fontSize: 16 }}>
              {otherName.charAt(0)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "800", color: COLORS.ink, fontSize: 16 }}>
              {otherName}
            </Text>
            {listing ? (
              <Text
                numberOfLines={1}
                style={{ color: COLORS.muted, fontSize: 12 }}
              >
                Re: {listing.title}
              </Text>
            ) : null}
          </View>
        </View>
      </SafeAreaView>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flex: 1 }}
        bottomOffset={20}
      >
        {messages.length === 0 ? (
          <View style={{ flex: 1 }}>
            {/* Safety note */}
            <View
              style={{
                backgroundColor: COLORS.tealLight,
                margin: 16,
                borderRadius: 14,
                padding: 14,
                flexDirection: "row",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <ShieldCheck color={COLORS.tealDark} size={18} />
              <Text
                style={{ color: COLORS.tealDark, fontSize: 13, flex: 1, lineHeight: 19 }}
              >
                <Text style={{ fontWeight: "800" }}>Pickup coordination only.</Text>
                {" "}Keep payment inside the app. Never share personal addresses.
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 44 }}>💬</Text>
              <Text
                style={{
                  color: COLORS.muted,
                  marginTop: 10,
                  fontWeight: "600",
                }}
              >
                Start the conversation
              </Text>
            </View>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 16, gap: 8 }}
            renderItem={({ item }) => <Bubble msg={item} />}
            onContentSizeChange={() =>
              listRef.current?.scrollToEnd({ animated: false })
            }
          />
        )}

        {/* Quick replies */}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
            paddingHorizontal: 14,
            paddingBottom: 8,
          }}
        >
          {QUICK_REPLIES.map((q) => (
            <Pressable
              key={q}
              onPress={() => send(q)}
              style={{
                backgroundColor: COLORS.tealLight,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: COLORS.tealDark, fontWeight: "600", fontSize: 13 }}>
                {q}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Input */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            paddingHorizontal: 14,
            paddingVertical: 10,
            backgroundColor: "#fff",
            borderTopWidth: 1,
            borderTopColor: COLORS.line,
            gap: 10,
          }}
        >
          <TextInput
            testID="chat-input"
            value={text}
            onChangeText={setText}
            placeholder="Message…"
            placeholderTextColor={COLORS.muted}
            multiline
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: COLORS.line,
              borderRadius: 20,
              paddingHorizontal: 16,
              paddingVertical: 10,
              fontSize: 15,
              color: COLORS.ink,
              maxHeight: 100,
              backgroundColor: COLORS.bg,
            }}
          />
          <Pressable
            testID="send-button"
            onPress={() => send()}
            disabled={!text.trim()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: text.trim() ? COLORS.teal : COLORS.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Send color="#fff" size={18} />
          </Pressable>
        </View>
        <SafeAreaView edges={["bottom"]} />
      </KeyboardAwareScrollView>
    </View>
  );
}

function Bubble({ msg }: { msg: ChatMessage }) {
  return (
    <View
      style={{
        alignSelf: msg.fromMe ? "flex-end" : "flex-start",
        maxWidth: "78%",
      }}
    >
      <View
        style={{
          backgroundColor: msg.fromMe ? COLORS.teal : "#fff",
          borderRadius: msg.fromMe
            ? 20
            : 20,
          borderBottomRightRadius: msg.fromMe ? 4 : 20,
          borderBottomLeftRadius: msg.fromMe ? 20 : 4,
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderWidth: msg.fromMe ? 0 : 1,
          borderColor: COLORS.line,
        }}
      >
        <Text
          style={{
            color: msg.fromMe ? "#fff" : COLORS.ink,
            fontSize: 15,
            lineHeight: 20,
          }}
        >
          {msg.text}
        </Text>
      </View>
      <Text
        style={{
          color: COLORS.muted,
          fontSize: 11,
          marginTop: 3,
          alignSelf: msg.fromMe ? "flex-end" : "flex-start",
          marginHorizontal: 4,
        }}
      >
        {timeAgo(msg.sentAt)}
      </Text>
    </View>
  );
}
