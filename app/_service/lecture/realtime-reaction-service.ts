import { ensureAnonymousUser, getAudienceSupabaseClient } from "@/app/_infrastructure/supabase/client";

export async function subscribeToRealtimeReactions(
  topic: string,
  event: string,
  onPayload: (payload: unknown) => void,
  onError: (error: unknown) => void,
  /** 같은 토픽의 다른 이벤트. payload 없이 신호로만 받는다. */
  signals: readonly { event: string; handler: () => void }[] = [],
  /** 부른 쪽이 이미 구독을 그만뒀는지. 그만뒀으면 채널을 만들지 않는다. */
  isActive: () => boolean = () => true
): Promise<() => void> {
  const client = getAudienceSupabaseClient();
  if (!client) {
    const channel = new BroadcastChannel(topic);
    channel.onmessage = ({ data }) => { if (data?.event === event) onPayload(data.payload); };
    return () => channel.close();
  }

  await ensureAnonymousUser();
  // client.channel() 은 같은 토픽의 채널이 있으면 그 객체를 그대로 돌려준다. 그만둔 호출(개발 모드는 effect 를 두 번 돌린다)이
  // 채널을 만들면 다음 구독이 같은 객체를 물려받고, 그만둔 쪽이 닫을 때 같이 끊긴다.
  if (!isActive()) return () => {};
  const channel = client
    .channel(topic)
    .on("broadcast", { event }, ({ payload }) => onPayload(payload));
  for (const signal of signals) channel.on("broadcast", { event: signal.event }, () => signal.handler());
  channel.subscribe((status, error) => {
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onError(error ?? status);
  });
  return () => { void client.removeChannel(channel); };
}

export async function publishRealtimeReaction(topic: string, event: string, payload: Record<string, unknown>, keepalive = false) {
  const client = getAudienceSupabaseClient();
  if (!client) {
    const channel = new BroadcastChannel(topic);
    channel.postMessage({ event, payload });
    channel.close();
    return;
  }
  // 같은 토픽을 이미 구독 중이면 그 채널로 보낸다. 종료 중(keepalive)에는 인증 Promise를 기다리지 않는다.
  const subscribed = keepalive ? undefined : client.getChannels().find((channel) => channel.subTopic === topic);
  if (subscribed) {
    await ensureAnonymousUser();
    await subscribed.httpSend(event, payload);
    return;
  }
  // 구독하지 않는 토픽은 채널을 만들지 않고 REST로 보낸다. 잠깐 만들었다 지우는 채널은 같은 순간에 시작한 구독이
  // 물려받아 같이 끊긴다(client.channel() 은 있는 채널을 그대로 돌려준다).
  // 공개 broadcast는 publishable key로 보낸다.
  const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/broadcast/${encodeURIComponent(topic)}/events/${encodeURIComponent(event)}`, {
    method: "POST",
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive,
  });
  if (!response.ok) throw new Error(`Realtime broadcast failed (${response.status})`);
}
