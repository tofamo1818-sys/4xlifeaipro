
CREATE TABLE public.signals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pair TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('LONG','SHORT')),
  entry NUMERIC NOT NULL,
  sl NUMERIC NOT NULL,
  tp1 NUMERIC NOT NULL,
  tp2 NUMERIC NOT NULL,
  tp3 NUMERIC NOT NULL,
  current_price NUMERIC NOT NULL,
  distance_pips NUMERIC NOT NULL,
  max_distance NUMERIC NOT NULL,
  distance_unit TEXT NOT NULL,
  score INT NOT NULL,
  reasoning TEXT NOT NULL,
  checklist JSONB NOT NULL,
  session TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
  tp1_hit BOOLEAN NOT NULL DEFAULT false,
  tp2_hit BOOLEAN NOT NULL DEFAULT false,
  outcome TEXT CHECK (outcome IN ('TP1','TP2','TP3','SL')),
  closed_at TIMESTAMPTZ,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.signals TO authenticated;
GRANT ALL ON public.signals TO service_role;

ALTER TABLE public.signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own signals" ON public.signals FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own signals" ON public.signals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own signals" ON public.signals FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own signals" ON public.signals FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX signals_user_status_idx ON public.signals(user_id, status);

CREATE TRIGGER signals_set_updated_at BEFORE UPDATE ON public.signals
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
