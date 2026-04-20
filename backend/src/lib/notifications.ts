interface PushMessage {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export async function sendPushNotifications(messages: PushMessage[]): Promise<void> {
  const valid = messages.filter((m) => m.token && m.token.startsWith("ExponentPushToken["));
  if (valid.length === 0) return;

  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(valid.map((m) => ({
        to: m.token,
        title: m.title,
        body: m.body,
        data: m.data ?? {},
        sound: "default",
      }))),
    });
  } catch (err) {
    console.error("[notifications] push send failed:", err);
  }
}
