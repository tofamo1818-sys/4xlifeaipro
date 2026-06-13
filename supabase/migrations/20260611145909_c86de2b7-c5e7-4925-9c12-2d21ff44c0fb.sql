DROP POLICY IF EXISTS "Users view own signals" ON public.signals;
CREATE POLICY "Anyone authenticated can view signals" ON public.signals FOR SELECT TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS signals_status_pair_idx ON public.signals(status, pair);