ALTER POLICY "players_all_own" ON public.players USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);
ALTER POLICY "match_lineups_all_own" ON public.match_lineups USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);
ALTER POLICY "match_corrections_all_own" ON public.match_corrections USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);
ALTER POLICY "finding_uses_all_own" ON public.finding_uses USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);