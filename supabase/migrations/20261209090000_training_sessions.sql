-- 9 Dec 2026: the training builder. A coach's session plans (drills, drawings, groups, who is coming) and the drills
-- they keep for reuse. One row per session; the plan is JSON so an old session always opens exactly as it was saved.
-- Attendance holds player ids from public.players (the coach's own squad) plus free-text guest names.

CREATE TABLE public.training_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT '',
  team TEXT NOT NULL DEFAULT '',
  date DATE,
  start_time TEXT NOT NULL DEFAULT '18:00',
  focus TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  drills JSONB NOT NULL DEFAULT '[]'::jsonb,
  attendance JSONB NOT NULL DEFAULT '{"present": [], "guests": []}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.training_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "training_sessions_all_own" ON public.training_sessions FOR ALL TO authenticated
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE INDEX training_sessions_owner_idx ON public.training_sessions (owner_id, date DESC);
CREATE TRIGGER training_sessions_touch BEFORE UPDATE ON public.training_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- "My drills": a coach's own drills, saved from a session to reuse in the next one.
CREATE TABLE public.training_drills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  drill JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.training_drills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "training_drills_all_own" ON public.training_drills FOR ALL TO authenticated
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE INDEX training_drills_owner_idx ON public.training_drills (owner_id);
CREATE TRIGGER training_drills_touch BEFORE UPDATE ON public.training_drills
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
