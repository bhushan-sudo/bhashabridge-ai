-- ============================================================================
-- BhashaBridge AI  ·  Development seed  (NOT for production)
--
-- Run AFTER the migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed.sql
--   (or paste into the Supabase SQL editor)
--
-- Creates two demo auth users (password: Password123!), lets the sign-up
-- trigger create their profiles and preferences, then adds demo translations,
-- a saved phrase and usage logs. Every statement is idempotent.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Demo auth users. Written straight into auth.users, which is how the
--    Supabase docs show seeding; in production users are created by the API.
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated', 'authenticated', 'asha@example.com',
    '$2a$10$IZeTthvaEHwsuAQypDIoUupzWPWHfpEaK/5iaJuM1YHn3B4d31L46',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Asha Rao"}'::jsonb,
    now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated', 'authenticated', 'ravi@example.com',
    '$2a$10$IZeTthvaEHwsuAQypDIoUupzWPWHfpEaK/5iaJuM1YHn3B4d31L46',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Ravi Kumar"}'::jsonb,
    now(), now()
  )
on conflict (id) do nothing;

-- Email/password sign-in also needs an auth.identities row on current Supabase
-- versions. The block is defensive: on a version without that table/columns the
-- seed still finishes (you can instead add the users from Dashboard → Auth).
do $$
begin
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values
    (gen_random_uuid(), '11111111-1111-4111-8111-111111111111',
     '{"sub":"11111111-1111-4111-8111-111111111111","email":"asha@example.com","email_verified":true}'::jsonb,
     'email', '11111111-1111-4111-8111-111111111111', now(), now(), now()),
    (gen_random_uuid(), '22222222-2222-4222-8222-222222222222',
     '{"sub":"22222222-2222-4222-8222-222222222222","email":"ravi@example.com","email_verified":true}'::jsonb,
     'email', '22222222-2222-4222-8222-222222222222', now(), now(), now())
  on conflict do nothing;
exception
  when others then
    raise notice 'auth.identities seed skipped (%): create the demo users from the Supabase dashboard if password sign-in is needed.', sqlerrm;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Demo translations (the trigger has already created the profiles)
-- ---------------------------------------------------------------------------
insert into public.translations
  (id, user_id, source_text, translated_text, source_language, target_language,
   translation_mode, perspective, model_used, input_type, created_at)
values
  ('aaaaaaaa-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'नमस्ते, आप कैसे हैं?', 'வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?', 'hi-IN', 'ta-IN',
   'modern-colloquial', 'neutral', 'mayura:v1', 'text', now() - interval '3 days'),

  ('aaaaaaaa-0002-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111',
   'Where is the nearest railway station?', 'सबसे नज़दीकी रेलवे स्टेशन कहाँ है?', 'en-IN', 'hi-IN',
   'formal', 'neutral', 'mayura:v1', 'voice', now() - interval '2 days'),

  ('aaaaaaaa-0003-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111',
   'कृपया मेरी मदद कीजिए।', 'कृपया माझी मदत करा.', 'hi-IN', 'mr-IN',
   'formal', 'neutral', 'mayura:v1', 'text', now() - interval '1 day'),

  ('bbbbbbbb-0001-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222',
   'धन्यवाद!', 'Thank you!', 'hi-IN', 'en-IN',
   'formal', 'neutral', 'mayura:v1', 'text', now() - interval '6 hours')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Saved phrases (one per user)
-- ---------------------------------------------------------------------------
insert into public.saved_phrases (id, user_id, translation_id, note)
values
  ('cccccccc-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'aaaaaaaa-0001-4000-8000-000000000001', 'Greeting for the shop counter'),
  ('cccccccc-0002-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222',
   'bbbbbbbb-0001-4000-8000-000000000001', 'Thank-you line')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4. Usage logs
-- ---------------------------------------------------------------------------
insert into public.usage_logs (id, user_id, model_name, operation_type, status, processing_time_ms, created_at)
values
  ('dddddddd-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'mayura:v1', 'translation', 'success', 640, now() - interval '3 days'),
  ('dddddddd-0002-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'saaras:v4', 'speech_to_text', 'success', 2100, now() - interval '2 days'),
  ('dddddddd-0003-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'bulbul:v3', 'text_to_speech', 'timeout', 30000, now() - interval '2 days'),
  ('dddddddd-0004-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'mayura:v1', 'translation', 'success', 590, now() - interval '6 hours')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 5. One user customises their preferences (proves the update trigger works)
-- ---------------------------------------------------------------------------
update public.user_preferences
   set preferred_language = 'hi-IN',
       default_target_language = 'ta-IN',
       preferred_voice = 'priya'
 where user_id = '11111111-1111-4111-8111-111111111111';
