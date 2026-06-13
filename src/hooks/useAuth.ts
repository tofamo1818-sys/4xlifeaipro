import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Plan = "free" | "premium" | "vip";

export interface AuthState {
  session: Session | null;
  user: User | null;
  plan: Plan;
  loading: boolean;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [plan, setPlan] = useState<Plan>("free");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listener FIRST (synchronous setState only)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s?.user) {
        // defer DB call
        setTimeout(() => loadPlan(s.user!.id), 0);
      } else {
        setPlan("free");
      }
    });

    // Then check existing session
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user) loadPlan(s.user.id);
      setLoading(false);
    });

    // "Remember me" — sign out on tab close when user opted out
    const handleUnload = () => {
      try {
        if (localStorage.getItem("auth_remember") !== "1") {
          void supabase.auth.signOut();
        }
      } catch {}
    };
    window.addEventListener("pagehide", handleUnload);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener("pagehide", handleUnload);
    };
  }, []);

  const loadPlan = async (userId: string) => {
    const { data } = await supabase
      .from("user_plans")
      .select("plan")
      .eq("user_id", userId)
      .maybeSingle();
    if (data?.plan) setPlan(data.plan as Plan);
  };

  return { session, user: session?.user ?? null, plan, loading };
}

export async function signOut() {
  await supabase.auth.signOut();
}
