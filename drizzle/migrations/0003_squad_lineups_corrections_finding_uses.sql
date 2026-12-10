CREATE TABLE public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  shirt INTEGER,
  position TEXT NOT NULL DEFAULT '',
  birth_year INTEGER,
  active BOOLEAN NOT NULL DEFAULT true,
  consent_status TEXT NOT NULL DEFAULT 'none',
  consent_at TIMESTAMPTZ,
  consent_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.players TO authenticated;
GRANT ALL ON public.players TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players_all_own" ON public.players FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE INDEX players_owner_idx ON public.players (owner_id, active);
CREATE INDEX players_team_idx ON public.players (team_id);

CREATE TABLE public.match_lineups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  match_id TEXT NOT NULL,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  started BOOLEAN NOT NULL DEFAULT true,
  minute_on INTEGER NOT NULL DEFAULT 0,
  minute_off INTEGER,
  shirt INTEGER,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (match_id, player_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_lineups TO authenticated;
GRANT ALL ON public.match_lineups TO service_role;
ALTER TABLE public.match_lineups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "match_lineups_all_own" ON public.match_lineups FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE INDEX match_lineups_match_idx ON public.match_lineups (owner_id, match_id);
CREATE INDEX match_lineups_player_idx ON public.match_lineups (player_id);

CREATE TABLE public.match_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  match_id TEXT NOT NULL,
  field TEXT NOT NULL,
  value JSONB NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, match_id, field)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_corrections TO authenticated;
GRANT ALL ON public.match_corrections TO service_role;
ALTER TABLE public.match_corrections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "match_corrections_all_own" ON public.match_corrections FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE TABLE public.finding_uses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  match_id TEXT NOT NULL,
  finding_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  headline TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, match_id, finding_id, kind)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finding_uses TO authenticated;
GRANT ALL ON public.finding_uses TO service_role;
ALTER TABLE public.finding_uses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "finding_uses_all_own" ON public.finding_uses FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE INDEX finding_uses_match_idx ON public.finding_uses (owner_id, match_id);

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER players_touch BEFORE UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER match_lineups_touch BEFORE UPDATE ON public.match_lineups FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();