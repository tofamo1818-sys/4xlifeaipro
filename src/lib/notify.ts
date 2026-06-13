// Tiny event bus so any existing code can fire a notification without imports:
//   window.dispatchEvent(new CustomEvent("4xlife:notify", { detail: { type, message, pair } }))
// Or call notify({...}) below.
export type NotifyType =
  | "new_signal" | "tp1_hit" | "tp2_hit" | "tp3_hit" | "sl_hit"
  | "scan_complete" | "plan_activated" | "price_alert" | "support_reply";

export interface NotifyPayload {
  type: NotifyType;
  message: string;
  pair?: string | null;
}

export function notify(payload: NotifyPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("4xlife:notify", { detail: payload }));
}
