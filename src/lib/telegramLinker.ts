// ════════════════════════════════════════
// SECTION 5 — TELEGRAM CHANNELS
// ════════════════════════════════════════

import {
  sendTelegramMessage,
  notifyAdmin,
  formatSignalMessage,
  TELEGRAM_FREE_CHANNEL,
  TELEGRAM_VIP_CHANNEL,
  TELEGRAM_ADMIN_ID,
} from "./telegram.server";

interface SignalData {
  pair: string;
  direction: 'BUY' | 'SELL';
  quality: 'HIGH' | 'MEDIUM' | 'LOW';
  session: string;
  entry?: number;
  sl?: number;
  tp1?: number;
  tp2?: number;
  tp3?: number;
  score?: number;
  risk?: 'LOW' | 'MEDIUM' | 'HIGH';
  winRate?: string;
}

export async function handleSignalFiredTelegramEvent(signal: SignalData) {
  // FREE CHANNEL (@forxLifeAI_Free):
  const freeMessage = `🔔 SIGNAL DETECTED — ${signal.pair}
━━━━━━━━━━━━━━━━━━━━
Direction: ${signal.direction}
Quality: ${signal.quality}
Session: ${signal.session}
━━━━━━━━━━━━━━━━━━━━
🔒 Full details = Premium only
Upgrade: https://tradelytics-ai.lovable.app/plans
━━━━━━━━━━━━━━━━━━━━
4xLifeAI Terminal 🤖`;

  await sendTelegramMessage(TELEGRAM_FREE_CHANNEL, freeMessage);

  // VIP CHANNEL (-3988173946):
  const vipMessage = `🚨 4xLifeAI VIP SIGNAL
━━━━━━━━━━━━━━━━━━━━
Pair:    ${signal.pair}
Signal:  ${signal.direction === 'BUY' ? '🟢 BUY' : '🔴 SELL'}
━━━━━━━━━━━━━━━━━━━━
Entry:   ${signal.entry ?? 'N/A'}
SL:     ${signal.sl ?? 'N/A'}
TP1:     ${signal.tp1 ?? 'N/A'}
TP2:     ${signal.tp2 ?? 'N/A'}
TP3:     ${signal.tp3 ?? 'N/A'}
━━━━━━━━━━━━━━━━━━━━
Score:   ${signal.score ?? 'X'}/10
Quality: ${signal.quality}
Risk:    ${signal.risk ?? 'MEDIUM'}
Win Rate:${signal.winRate ?? 'X-X%'}
Session: ${signal.session}
━━━━━━━━━━━━━━━━━━━━
4xLifeAI Terminal 🤖`;

  await sendTelegramMessage(TELEGRAM_VIP_CHANNEL, vipMessage);

  // ADMIN gets Signal fired alert
  await notifyAdmin(`🚨 Signal fired: ${signal.pair} ${signal.direction}`);
}

// TP/SL UPDATES (VIP channel only)
export async function handleTargetUpdateTelegramEvent(pair: string, eventType: 'TP1' | 'TP2' | 'TP3' | 'SL', pips?: number) {
  let updateMessage = '';
  switch(eventType) {
    case 'TP1': updateMessage = `✅ TP1 HIT — ${pair} +${pips ?? 0} pips +1R`; break;
    case 'TP2': updateMessage = `✅ TP2 HIT — ${pair} +${pips ?? 0} pips +2R`; break;
    case 'TP3': updateMessage = `🎯 TP3 HIT — ${pair} FULL PROFIT 🔥`; break;
    case 'SL':  updateMessage = `❌ SL HIT  — ${pair} -${pips ?? 0} pips -1R`; break;
  }
  if (updateMessage) {
    await sendTelegramMessage(TELEGRAM_VIP_CHANNEL, updateMessage);
  }
}

// ENTRY HIT alert (VIP channel + admin ping)
export async function handleEntryHitTelegramEvent(pair: string, direction: 'BUY' | 'SELL', entry: number) {
  const msg = `🎯 ENTRY HIT — ${pair} ${direction} @ ${entry}\nPosition is now LIVE.`;
  await sendTelegramMessage(TELEGRAM_VIP_CHANNEL, msg);
  await notifyAdmin(msg);
}

// ADMIN AND USER EVENTS HOOKS
export async function handleSystemEvents(event: string, meta: any) {
  const currentTime = new Date().toLocaleTimeString();

  switch(event) {
    case 'signup':
      await notifyAdmin(`👤 New signup: ${meta.email} [${currentTime}]`);
      if (meta.telegram_id) await sendTelegramMessage(meta.telegram_id, `Welcome to 4xLifeAI Terminal! Your registration is complete.`);
      break;
    case 'payment_submitted':
      await notifyAdmin(`💰 Payment submitted: ${meta.email} [${meta.plan}]`);
      break;
    case 'plan_activated':
      await notifyAdmin(`✅ Plan activated: ${meta.email} [${meta.plan}]`);
      if (meta.telegram_id) await sendTelegramMessage(meta.telegram_id, `🎉 Congratulations! Your Premium account [${meta.plan}] has been activated.`);
      break;
    case 'scan_complete':
      await notifyAdmin(`📊 Scan complete: ${meta.count} signals`);
      break;
    case 'support_ticket':
      await notifyAdmin(`🎫 Support ticket: ${meta.email} [${meta.subject}]`);
      break;
    case 'price_alert':
      await notifyAdmin(`🔔 Price alert: ${meta.email} [${meta.pair}]`);
      if (meta.telegram_id) await sendTelegramMessage(meta.telegram_id, `🔔 Price Alert Triggered: ${meta.pair} has hit your custom target zone!`);
      break;
  }
}
