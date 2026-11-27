-- Seed data for BADRYAH — THE JOURNEY.
-- Contains only (1) generic experience-type configuration and (2) clearly marked, UNPUBLISHED sample drafts.
-- Nothing here is a real claim. No coordinates, dates, awards or metrics are invented.
-- Re-running is safe (upserts by slug).

insert into public.experience_types (slug, name, description, icon, color, visual_style, sort_order) values
  ('project',      '{"en":"Project","ar":"مشروع"}',            '{"en":"Software, data or research projects","ar":"مشاريع برمجية أو بيانات أو بحثية"}', 'code-2',      '#7657E8', 'project',      10),
  ('hackathon',    '{"en":"Hackathon","ar":"هاكاثون"}',        '{"en":"","ar":""}', 'zap',         '#29D9E8', 'event',        20),
  ('training',     '{"en":"Training","ar":"تدريب"}',           '{"en":"","ar":""}', 'graduation-cap', '#D9E0F1', 'learning',  30),
  ('leadership',   '{"en":"Leadership","ar":"قيادة"}',         '{"en":"","ar":""}', 'flag',        '#7657E8', 'leadership',   40),
  ('volunteering', '{"en":"Volunteering","ar":"تطوع"}',        '{"en":"","ar":""}', 'heart-handshake', '#29D9E8', 'volunteering', 50),
  ('research',     '{"en":"Research","ar":"بحث"}',             '{"en":"","ar":""}', 'flask-conical', '#D9E0F1', 'research',   60),
  ('competition',  '{"en":"Competition","ar":"مسابقة"}',       '{"en":"","ar":""}', 'trophy',      '#7657E8', 'event',        70),
  ('event',        '{"en":"Event","ar":"فعالية"}',             '{"en":"","ar":""}', 'calendar',    '#29D9E8', 'event',        80),
  ('conference',   '{"en":"Conference","ar":"مؤتمر"}',         '{"en":"","ar":""}', 'mic',         '#D9E0F1', 'event',        90)
on conflict (slug) do nothing;

-- Example custom fields (configuration only; edit or remove them in the CMS).
insert into public.experience_type_fields (type_id, key, label, kind, required, options, sort_order)
select t.id, f.key, f.label::jsonb, f.kind::public.field_kind, f.required, f.options::jsonb, f.sort_order
from public.experience_types t
join (values
  ('project',    'repository_url', '{"en":"Repository URL","ar":"رابط المستودع"}', 'url',         false, '[]', 10),
  ('project',    'demo_url',       '{"en":"Live demo URL","ar":"رابط العرض المباشر"}', 'url',      false, '[]', 20),
  ('project',    'project_stage',  '{"en":"Project stage","ar":"مرحلة المشروع"}',  'select',      false,
     '[{"value":"idea","label":{"en":"Idea","ar":"فكرة"}},{"value":"prototype","label":{"en":"Prototype","ar":"نموذج أولي"}},{"value":"mvp","label":{"en":"MVP","ar":"منتج أولي"}},{"value":"launched","label":{"en":"Launched","ar":"مُطلق"}}]', 30),
  ('project',    'team_size',      '{"en":"Team size","ar":"حجم الفريق"}',          'number',      false, '[]', 40),
  ('hackathon',  'organizer',      '{"en":"Organizer","ar":"الجهة المنظمة"}',       'text',        false, '[]', 10),
  ('hackathon',  'track',          '{"en":"Track","ar":"المسار"}',                  'text',        false, '[]', 20),
  ('hackathon',  'outcome',        '{"en":"Outcome","ar":"النتيجة"}',               'text',        false, '[]', 30),
  ('training',   'provider',       '{"en":"Provider","ar":"الجهة المقدمة"}',        'text',        false, '[]', 10),
  ('training',   'hours',          '{"en":"Hours","ar":"عدد الساعات"}',             'number',      false, '[]', 20),
  ('training',   'certificate',    '{"en":"Certificate file","ar":"ملف الشهادة"}',  'file',        false, '[]', 30),
  ('conference', 'participation',  '{"en":"Participation","ar":"نوع المشاركة"}',    'select',      false,
     '[{"value":"attendee","label":{"en":"Attendee","ar":"حضور"}},{"value":"speaker","label":{"en":"Speaker","ar":"متحدث"}},{"value":"organizer","label":{"en":"Organizer","ar":"منظم"}}]', 10)
) as f(type_slug, key, label, kind, required, options, sort_order) on f.type_slug = t.slug
on conflict (type_id, key) do nothing;

-- Skills library: inactive until the admin confirms which ones apply (inactive skills are not public).
insert into public.skills (slug, name, category, icon, is_active) values
  ('python',            '{"en":"Python","ar":"بايثون"}',                         'Programming',   'code',        false),
  ('machine-learning',  '{"en":"Machine Learning","ar":"تعلم الآلة"}',           'AI & Data',     'brain',       false),
  ('data-analysis',     '{"en":"Data Analysis","ar":"تحليل البيانات"}',          'AI & Data',     'bar-chart-3', false),
  ('cybersecurity',     '{"en":"Cybersecurity","ar":"الأمن السيبراني"}',         'Security',      'shield',      false),
  ('web-development',   '{"en":"Web Development","ar":"تطوير الويب"}',           'Software',      'globe',       false),
  ('leadership',        '{"en":"Leadership","ar":"القيادة"}',                    'Leadership',    'users',       false),
  ('entrepreneurship',  '{"en":"Entrepreneurship","ar":"ريادة الأعمال"}',        'Innovation',    'rocket',      false)
on conflict (slug) do nothing;

-- Sample drafts. is_sample = true, status = draft, no location, no dates. Replace or delete in the CMS.
insert into public.experiences (slug, type_id, status, title, summary, description, show_on_map, is_sample)
select 'sample-mawqfiplus', t.id, 'draft',
  '{"en":"MawqfiPlus (sample — edit me)","ar":"موقفي بلس (نموذج — عدّلني)"}',
  '{"en":"Placeholder summary for a smart parking project. Replace with your own words before publishing.","ar":""}',
  '{"en":"Placeholder. Describe the problem, your role and what you built.","ar":""}',
  true, true
from public.experience_types t where t.slug = 'project'
on conflict (slug) do nothing;

insert into public.experiences (slug, type_id, status, title, summary, description, show_on_map, is_sample)
select 'sample-himayatik', t.id, 'draft',
  '{"en":"Himayatik (sample — edit me)","ar":"حمايتك (نموذج — عدّلني)"}',
  '{"en":"Placeholder summary for an AI child-safety project. Replace with your own words before publishing.","ar":""}',
  '{"en":"Placeholder. Describe the problem, your role and what you built.","ar":""}',
  true, true
from public.experience_types t where t.slug = 'project'
on conflict (slug) do nothing;

update public.site_settings set
  owner_name = '{"en":"BADRYAH","ar":"BADRYAH"}',
  tagline = '{"en":"Every Journey Leaves a Mark","ar":"لكل رحلة أثر"}'
where id = 1 and owner_name ->> 'en' = '';
