DROP POLICY IF EXISTS "Leitura pública de configurações" ON public.app_settings;
CREATE POLICY "Leitura pública apenas da disponibilidade da opção 90" ON public.app_settings
  FOR SELECT TO anon, authenticated
  USING (key = 'option_90_blocked');