ALTER TABLE public.profiles ADD COLUMN username text;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_format CHECK (username IS NULL OR username ~ '^[a-z0-9._-]{3,30}$');
CREATE UNIQUE INDEX profiles_username_key ON public.profiles (username) WHERE username IS NOT NULL;