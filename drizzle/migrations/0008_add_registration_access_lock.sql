INSERT INTO public.app_settings (key, value)
VALUES ('registration_locked', 'false')
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS "Leitura pública apenas da disponibilidade da opção 90" ON public.app_settings;

CREATE POLICY "Leitura pública das configurações de acesso"
ON public.app_settings
FOR SELECT
TO anon, authenticated
USING (key IN ('option_90_blocked', 'registration_locked'));