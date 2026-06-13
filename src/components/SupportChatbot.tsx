import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, Bot } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const QUICK_BUTTONS = [
  "How do I upgrade?",
  "How do I pay?",
  "How do signals work?",
  "Contact support",
];

const FAQ_RESPONSES: Record<string, string> = {
  "how do i upgrade?": "To upgrade your plan, go to the Plans page and click ACTIVATE on your desired plan (PREMIUM $49/mo or VIP PLATINUM $99/mo). You can pay with USDT via BEP20 or TRC20 network.",
  "how do i pay?": "We accept USDT payments via BEP20 or TRC20 network only. After selecting your plan, you'll see wallet addresses with QR codes. Send the exact amount and submit your transaction hash as proof. For help, contact @TOFIFX1 on Telegram.",
  "how do signals work?": "4xLifeAI uses Smart Money Concepts (SMC) to analyze market structure and generate signals. Each signal includes Entry, SL, and TP1/TP2/TP3 levels. Premium and VIP members get full signal details with unlimited pairs.",
  "contact support": "For direct support, message @TOFIFX1 on Telegram. We respond within 24 hours for general inquiries. VIP members get priority support.",
  "free": "The FREE plan gives you 3 signals per day on 1 pair (GBP/JPY), live prices for 10 pairs, and access to our community Telegram.",
  "premium": "PREMIUM is $49/month and includes unlimited pairs, full TP1/TP2/TP3/SL levels, liquidity scans, push notifications, and Telegram alerts.",
  "vip": "VIP PLATINUM is $99/month and includes everything in Premium plus private VIP Telegram group, custom pair scans, early feature access, and direct admin support.",
};

function getResponse(input: string): string {
  const lower = input.toLowerCase().trim();

  for (const [key, response] of Object.entries(FAQ_RESPONSES)) {
    if (lower.includes(key)) {
      return response;
    }
  }

  if (lower.includes("plan") || lower.includes("price") || lower.includes("cost")) {
    return "We offer 3 plans: FREE ($0 forever), PREMIUM ($49/month), and VIP PLATINUM ($99/month). Payment is via USDT on BEP20 or TRC20 network. Visit the Plans page for details.";
  }

  if (lower.includes("payment") || lower.includes("usdt") || lower.includes("crypto")) {
    return "We accept USDT payments only via BEP20 (BSC) or TRC20 (Tron) network. After selecting your plan, you'll see the wallet address and QR code. Always send on the correct network to avoid losing funds.";
  }

  if (lower.includes("ai") || lower.includes("what are you") || lower.includes("who are you")) {
    return "I am 4xLifeAI Support built into the app to help you with questions about plans, payments, and signals.";
  }

  return "I can help with questions about plans, payments, and signals. For other inquiries, please contact @TOFIFX1 on Telegram or use the Support page.";
}

export function SupportChatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hello! I'm 4xLifeAI Support. How can I help you today?" },
  ]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const send = (text: string) => {
    if (!text.trim()) return;

    const userMessage: Message = { role: "user", content: text.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");

    setTimeout(() => {
      const response = getResponse(text);
      setMessages((prev) => [...prev, { role: "assistant", content: response }]);
    }, 400);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send(input);
  };

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen(true)}
        className={`fixed bottom-5 right-5 z-50 flex size-14 items-center justify-center rounded-full bg-accent-cyan text-background shadow-[0_0_20px_rgba(34,211,238,0.5)] hover:brightness-110 transition ${open ? "hidden" : ""}`}
        aria-label="Open support chat"
      >
        <MessageCircle className="size-6" />
      </button>

      {/* Chat popup */}
      {open && (
        <div className="fixed bottom-5 right-5 z-50 flex h-[480px] w-[340px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-border bg-card shadow-2xl sm:w-[360px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <Bot className="size-5 text-accent-cyan" />
              <div>
                <p className="font-mono text-xs font-bold text-foreground">4xLifeAI Support</p>
                <p className="flex items-center gap-1 text-[10px] text-bull">
                  <span className="size-1.5 animate-pulse rounded-full bg-bull" /> Online
                </p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-lg px-3 py-2 text-xs ${
                  msg.role === "user"
                    ? "bg-accent-cyan text-background"
                    : "bg-muted text-foreground"
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
          </div>

          {/* Quick buttons */}
          <div className="flex flex-wrap gap-1.5 border-t border-border/40 px-3 py-2">
            {QUICK_BUTTONS.map((btn) => (
              <button
                key={btn}
                onClick={() => send(btn)}
                className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[10px] text-muted-foreground hover:border-accent-cyan hover:text-foreground transition-colors"
              >
                {btn}
              </button>
            ))}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-border/60 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 rounded-md border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-accent-cyan"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="grid size-9 place-items-center rounded-md bg-accent-cyan text-background disabled:opacity-50"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
