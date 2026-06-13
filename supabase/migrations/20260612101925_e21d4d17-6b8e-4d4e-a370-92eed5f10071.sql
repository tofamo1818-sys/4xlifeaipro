
ALTER TABLE public.signals
  ADD COLUMN IF NOT EXISTS tp3_hit boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sl_hit boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS result text,
  ADD COLUMN IF NOT EXISTS pips numeric,
  ADD COLUMN IF NOT EXISTS r_multiple numeric,
  ADD COLUMN IF NOT EXISTS duration text;

ALTER TABLE public.signals DROP CONSTRAINT IF EXISTS signals_result_check;
ALTER TABLE public.signals
  ADD CONSTRAINT signals_result_check CHECK (result IS NULL OR result = ANY (ARRAY['win'::text, 'loss'::text, 'cancelled'::text]));
