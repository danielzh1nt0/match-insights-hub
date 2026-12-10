ALTER POLICY event_reviews_select ON public.event_reviews USING ((select auth.uid()) = reviewed_by);
ALTER POLICY event_reviews_update ON public.event_reviews USING ((select auth.uid()) = reviewed_by) WITH CHECK ((select auth.uid()) = reviewed_by);
ALTER POLICY event_reviews_delete ON public.event_reviews USING ((select auth.uid()) = reviewed_by);
ALTER POLICY event_reviews_insert ON public.event_reviews WITH CHECK ((select auth.uid()) = reviewed_by);
ALTER TABLE public.event_reviews ADD CONSTRAINT event_reviews_match_event_reviewer_key UNIQUE (match_id, event_id, reviewed_by);
ALTER TABLE public.event_reviews DROP CONSTRAINT event_reviews_match_id_event_id_key;
CREATE INDEX event_reviews_reviewer_match_idx ON public.event_reviews (reviewed_by, match_id);