import { useState } from "react";
import { Target, X, Send, Lightbulb } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED_TOPICS = [
  "Explain SMC",
  "Risk management",
  "Best session to trade",
  "How to read signals",
];

const COACH_RESPONSES: Record<string, string> = {
  "explain smc": "Smart Money Concepts (SMC) is a trading methodology that tracks institutional order flow. Key concepts include: Order Blocks (where institutions placed orders), Fair Value Gaps (FVG - imbalances in price), Break of Structure (BOS - trend continuation signals), and Change of Character (CHoCH - potential reversals). 4xLifeAI analyzes these patterns to generate high-probability signals.",
  "risk management": "Proper risk management is essential for trading success: (1) Never risk more than 1-2% per trade, (2) Use consistent lot sizing based on account balance, (3) Always use stop losses (our signals include SL), (4) Don't over-leverage, (5) Target realistic R:R ratios (1:2 or better), (6) Avoid revenge trading after losses.",
  "best session to trade": "Best trading sessions depend on the pair: London Session (8AM-5PM GMT) is best for EUR, GBP pairs. New York Session (1PM-10PM GMT) is best for USD pairs. London-NY overlap (1PM-5PM GMT) has highest volatility and liquidity. Asian Session (12AM-9AM GMT) suits JPY and AUD pairs. Our signals consider optimal session timing.",
  "how to read signals": "Each 4xLifeAI signal includes: (1) Direction - BUY or SELL, (2) Entry price - where to open the trade, (3) SL - stop loss for risk management, (4) TP1, TP2, TP3 - take profit targets. Recommended approach: Enter at signal price, set SL immediately, take partial profits at each TP, or trail stops as price moves in your favor.",
  "bos": "Break of Structure (BOS) occurs when price breaks a significant swing high/low, confirming trend direction. Bullish BOS: price breaks above swing high. Bearish BOS: price breaks below swing low. BOS signals trend continuation and provides entry opportunities.",
  "choch": "Change of Character (CHoCH) is a potential reversal signal. It occurs when price breaks the most recent swing point against the trend. Bullish CHoCH in downtrend signals possible reversal up. Bearish CHoCH in uptrend signals possible reversal down. Always wait for confirmation.",
  "order block": "Order Blocks (OB) are zones where institutional orders were placed. Bullish OB: last down candle before a strong bullish move. Bearish OB: last up candle before a strong bearish move. Price often returns to OBs before continuing. Our signals identify high-probability OB zones.",
  "fvg": "Fair Value Gap (FVG) is a price imbalance where buying/selling pressure created a gap. These gaps often get filled. Bullish FVG: gap between candle 1 low and candle 3 high. Bearish FVG: gap between candle 1 high and candle 3 low. Price tends to return to fill FVGs.",
  "liquidity": "Liquidity zones are areas where stop losses cluster - typically above swing highs or below swing lows. Smart money hunts these liquidity pools before reversing. When liquidity is taken, price often reverses. 4xLifeAI identifies liquidity sweeps for entry signals.",
};

function getCoaching(input: string): string {
  const lower = input.toLowerCase().trim();

  for (const [key, response] of Object.entries(COACH_RESPONSES)) {
    if (lower.includes(key)) {
      return response;
    }
  }

  if (lower.includes("ai") || lower.includes("what are you") || lower.includes("who are you")) {
    return "I am 4xLifeAI Coach built to help you trade smarter. I can explain SMC concepts, risk management, session timing, and how to interpret our signals.";
  }

  if (lower.includes("help") || lower.includes("teach") || lower.includes("learn")) {
    return "I can help you understand: Smart Money Concepts (SMC), BOS/CHoCH patterns, Order Blocks, Fair Value Gaps (FVG), Liquidity concepts, Risk management strategies, and how to read 4xLifeAI signals. What would you like to learn?";
  }

  if (lower.includes("signal") || lower.includes("trade")) {
    return "Our signals are generated using SMC analysis. Each signal includes Entry, SL, and TP1/TP2/TP3 targets. Premium and VIP members get full signal details. Always use proper risk management with every trade.";
  }

  if (lower.includes("tp") || lower.includes("target") || lower.includes("take profit")) {
    "We provide multiple take profit targets: TP1 (conservative), TP2 (moderate), TP3 (aggressive). Recommended approach: Take partial profits at each TP level. Many traders take 50% at TP1, 30% at TP2, and trail the rest to TP3.";
  }

  return "I can help you with SMC concepts like BOS, CHoCH, Order Blocks, FVG, liquidity zones, risk management, and trading sessions. Ask me anything about trading strategies!";
}

interface AICoachPanelProps {
  open: boolean;
  onClose: () => void;
}

export function AICoachPanel({ open, onClose }: AICoachPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Welcome to 4xLifeAI Coach! I can help you understand Smart Money Concepts, risk management, and how to trade our signals effectively. What would you like to learn?" },
  ]);
  const [input, setInput] = useState("");

  const send = (text: string) => {
    if (!text.trim()) return;

    setMessages((prev) => [...prev, { role: "user", content: text.trim() }]);
    setInput("");

    setTimeout(() => {
      const response = getCoaching(text);
      setMessages((prev) => [...prev, { role: "assistant", content: response }]);
    }, 500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send(input);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:inset-auto lg:right-0 lg:top-0 lg:h-full lg:w-[380px]">
      {/* Backdrop (mobile only) */}
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm lg:hidden" onClick={onClose} />

      {/* Panel */}
      <aside className="absolute right-0 top-0 h-full w-full max-w-[380px] border-l border-border/60 bg-background/95 backdrop-blur-xl flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <Target className="size-5 text-accent-cyan" />
            <div>
              <p className="font-mono text-xs font-bold text-foreground">4xLifeAI Coach</p>
              <p className="text-[10px] text-muted-foreground">Your trading mentor</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="grid size-8 place-items-center rounded-md border border-border bg-card/60 text-muted-foreground hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[90%] rounded-xl px-4 py-2.5 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-accent-cyan text-background"
                  : "bg-card border border-border text-foreground"
              }`}>
                {msg.content}
              </div>
            </div>
          ))}
        </div>

        {/* Suggested topics */}
        {messages.length <= 2 && (
          <div className="border-t border-border/40 px-4 py-3">
            <div className="flex items-center gap-1.5 mb-2">
              <Lightbulb className="size-3.5 text-amber-400" />
              <p className="text-[10px] font-bold text-muted-foreground">SUGGESTED TOPICS</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_TOPICS.map((topic) => (
                <button
                  key={topic}
                  onClick={() => send(topic)}
                  className="rounded-full border border-accent-cyan/40 bg-accent-cyan/10 px-3 py-1.5 text-[11px] text-accent-cyan hover:bg-accent-cyan/20 transition-colors"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-border/60 p-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about trading..."
            className="flex-1 rounded-md border border-border bg-background/60 px-3 py-2.5 text-xs text-foreground outline-none focus:border-accent-cyan"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="grid size-9 place-items-center rounded-md bg-accent-cyan text-background disabled:opacity-50"
          >
            <Send className="size-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
