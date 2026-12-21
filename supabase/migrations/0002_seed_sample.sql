-- ============================================================================
-- CHARMINAR ARENA — Sample Seed Data (ALL rows explicitly flagged is_sample=true)
-- ============================================================================
-- IMPORTANT: Run ONLY on development/staging databases, or clean sample rows
-- with: DELETE FROM <table> WHERE is_sample = true; before going live.
-- Never seed real phone numbers, emails, or plaintext room passwords.

-- Fixed UUIDs for idempotent re-seeding
-- Games (4 minarets of the Charminar)
insert into public.games (id, slug, name, short_name, description, minaret_index, accent_color, modes, sort_order, is_sample)
values
  ('10000000-0000-4000-8000-000000000001', 'bgmi', 'Battlegrounds Mobile India', 'BGMI', 'Four-squad tactical survival across Erangel, Miramar, and Sanhok lobbies tuned for Hyderabad contenders.', 0, '#C59B45', array['solo','duo','squad']::public.game_mode[], 1, true),
  ('10000000-0000-4000-8000-000000000002', 'cod-mobile', 'Call of Duty: Mobile', 'COD:M', 'High-tempo Search & Destroy brackets and tight Hardpoint eliminations under neon floodlights.', 1, '#D7263D', array['solo','duo','squad']::public.game_mode[], 2, true),
  ('10000000-0000-4000-8000-000000000003', 'free-fire-max', 'Free Fire MAX', 'FF MAX', 'Fast-drop Bermuda and Purgatory skirmishes rewarding aggressive early rotations and crisp finishes.', 2, '#12A594', array['solo','duo','squad']::public.game_mode[], 3, true),
  ('10000000-0000-4000-8000-000000000004', 'farlight-84', 'Farlight 84', 'FL84', 'Vertical jetpack battles and high-velocity hero-shooter duels built for modern mobile rosters.', 3, '#E9DFC8', array['solo','duo','squad']::public.game_mode[], 4, true)
on conflict (slug) do nothing;

-- Points Rules
insert into public.points_rules (id, name, game_id, mode, placement_points, kill_points, tie_break_order, is_default, is_sample)
values
  ('20000000-0000-4000-8000-000000000001', 'Standard BGMI Squad (10-pt WWCD)', '10000000-0000-4000-8000-000000000001', 'squad', '{"1":10,"2":6,"3":5,"4":4,"5":3,"6":2,"7":1,"8":1}'::jsonb, 1, array['total_points','wins','placement_points','kills','best_placement'], true, true),
  ('20000000-0000-4000-8000-000000000002', 'Free Fire MAX Turbo (12-pt Booyah)', '10000000-0000-4000-8000-000000000003', 'squad', '{"1":12,"2":9,"3":8,"4":7,"5":6,"6":4,"7":2,"8":1}'::jsonb, 1, array['total_points','wins','kills','placement_points','best_placement'], false, true),
  ('20000000-0000-4000-8000-000000000003', 'Farlight 84 Skyfall (15-pt Apex)', '10000000-0000-4000-8000-000000000004', 'squad', '{"1":15,"2":12,"3":9,"4":6,"5":4,"6":2,"7":1,"8":1}'::jsonb, 1.5, array['total_points','wins','kills','placement_points','best_placement'], false, true),
  ('20000000-0000-4000-8000-000000000004', 'COD:M Elimination (Win Bonus)', '10000000-0000-4000-8000-000000000002', 'squad', '{"1":3,"2":0}'::jsonb, 0.25, array['total_points','wins','kills','best_placement'], false, true)
on conflict (id) do nothing;

-- Sample Players (no PII populated)
insert into public.players (id, clerk_user_id, handle, display_name, bio, role, primary_game_id, in_game_ids, is_sample)
values
  ('30000000-0000-4000-8000-000000000001', null, 'nizam-blade', 'Aarav Rao', 'IGL and anchor based in Banjara Hills. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000001', '{"bgmi":"5501122334"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000002', null, 'deccan-kestrel', 'Zoya Mirza', 'Entry fragger focusing on tight CQC holds. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000002', '{"cod-mobile":"CODM-88210"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000003', null, 'golconda-vex', 'Karthik Reddy', 'Fast-rotate rusher for Bermuda customs. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000003', '{"free-fire-max":"FFM-441098"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000004', null, 'hussain-zero', 'Rohan Kulkarni', 'Jetpack flanker and sniper flex. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000004', '{"farlight-84":"FL84-77204"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000005', null, 'jubilee-arc', 'Meera Nair', 'Support grenade specialist and scout. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000001', '{"bgmi":"5509988776"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000006', null, 'secbad-fang', 'Farhan Ali', 'S&D clutch caller and SMG main. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000002', '{"cod-mobile":"CODM-71029"}'::jsonb, true)
on conflict (id) do nothing;

-- Sample Teams
insert into public.teams (id, slug, name, tag, captain_player_id, primary_game_id, region, bio, is_sample)
values
  ('40000000-0000-4000-8000-000000000001', 'deccan-ronin', 'Deccan Ronin', 'DRN', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Hyderabad', 'Sample squad forged in Old City late-night scrims.', true),
  ('40000000-0000-4000-8000-000000000002', 'charminar-vanguard', 'Charminar Vanguard', 'CMV', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Hyderabad', 'Sample tactical roster specializing in Search & Destroy.', true),
  ('40000000-0000-4000-8000-000000000003', 'golconda-crimson', 'Golconda Crimson', 'GLC', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'Secunderabad', 'Sample high-aggression Free Fire MAX unit.', true),
  ('40000000-0000-4000-8000-000000000004', 'pearl-city-pulse', 'Pearl City Pulse', 'PCP', '30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'HITEC City', 'Sample aerial dive squad competing in Farlight 84.', true)
on conflict (slug) do nothing;

insert into public.team_members (team_id, player_id, in_game_name, in_game_id, role)
values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'NizamBlade', '5501122334', 'captain'),
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000005', 'JubileeArc', '5509988776', 'member'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'DeccanKestrel', 'CODM-88210', 'captain'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000006', 'SecbadFang', 'CODM-71029', 'member'),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', 'GolcondaVex', 'FFM-441098', 'captain'),
  ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', 'HussainZero', 'FL84-77204', 'captain')
on conflict (team_id, player_id) do nothing;

-- Sample Tournaments (entry_fee = 0; free entry now)
insert into public.tournaments (
  id, slug, title, game_id, mode, status, format, description, rules_md, eligibility_md,
  prize_pool_text, prize_breakdown, entry_fee, venue_type, venue_area, max_slots,
  registration_opens_at, registration_closes_at, starts_at, ends_at, points_rule_id, is_sample
)
values
  (
    '50000000-0000-4000-8000-000000000001',
    'hyderabad-night-crown-bgmi-s1',
    'Hyderabad Night Crown — BGMI S1',
    '10000000-0000-4000-8000-000000000001',
    'squad',
    'registration_open',
    'battle_royale',
    'Signature 4-map Erangel/Miramar/Sanhok showcase for Hyderabad squads. Sample tournament data.',
    E'- Emulators, tablets outside allowed tier, and third-party scripts are strictly banned.\n- Check-in opens 30 minutes prior to first drop (IST).\n- Captains must keep their approved lineup active throughout the lobby.\n- Room ID & Password release only inside My Matches after approval.',
    E'- Open to players in and near Hyderabad.\n- Free entry (₹0). No payment required.\n- Players under 18 must submit parent or guardian consent.',
    '₹50,000 (Sample)',
    '[{"place":"1st","reward":"₹25,000 + Trophy"},{"place":"2nd","reward":"₹15,000"},{"place":"3rd","reward":"₹7,000"},{"place":"MVP","reward":"₹3,000"}]'::jsonb,
    0,
    'hybrid',
    'Banjara Hills LAN Finals / Online Qualifiers',
    16,
    now() - interval '3 days',
    now() + interval '10 days',
    now() + interval '12 days',
    now() + interval '14 days',
    '20000000-0000-4000-8000-000000000001',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    'crimson-arch-codm-bracket',
    'Crimson Arch Invitational — COD:M',
    '10000000-0000-4000-8000-000000000002',
    'squad',
    'live',
    'single_elimination',
    'Single-elimination Search & Destroy bracket featuring four seed squads. Sample tournament data.',
    E'- Best-of-3 Search & Destroy.\n- Map picks alternate with lower seed banning first.\n- Disconnections are allowed one 3-minute tactical pause per map.',
    E'- Approved roster only.\n- Players under 18 require guardian consent.',
    '₹30,000 (Sample)',
    '[{"place":"1st","reward":"₹18,000"},{"place":"2nd","reward":"₹8,000"},{"place":"3rd-4th","reward":"₹2,000 each"}]'::jsonb,
    0,
    'online',
    'Hyderabad (Online)',
    8,
    now() - interval '15 days',
    now() - interval '2 days',
    now() - interval '1 hour',
    now() + interval '2 days',
    '20000000-0000-4000-8000-000000000004',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000003',
    'emerald-drop-ffmax-duo',
    'Emerald Drop — Free Fire MAX Duo',
    '10000000-0000-4000-8000-000000000003',
    'duo',
    'registration_open',
    'battle_royale',
    'Fast-paced Bermuda and Purgatory duo circuit. Sample tournament data.',
    E'- No character skill exploits or stream sniping.\n- Tie-breakers follow total points, Booyahs, kills, placement points.',
    E'- Duos of 2 verified players.\n- Free entry (₹0).',
    '₹20,000 (Sample)',
    '[{"place":"1st","reward":"₹12,000"},{"place":"2nd","reward":"₹5,000"},{"place":"3rd","reward":"₹3,000"}]'::jsonb,
    0,
    'online',
    'Hyderabad (Online)',
    24,
    now() - interval '1 day',
    now() + interval '18 days',
    now() + interval '20 days',
    now() + interval '20 days' + interval '5 hours',
    '20000000-0000-4000-8000-000000000002',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000004',
    'skyfall-solo-farlight-84',
    'Skyfall Solo Blitz — Farlight 84',
    '10000000-0000-4000-8000-000000000004',
    'solo',
    'registration_open',
    'battle_royale',
    'Solo jetpack skirmish for Hyderabad aerial duelists. Sample tournament data.',
    E'- Standard solo ruleset across 3 consecutive lobbies.\n- Zero teaming tolerated.',
    E'- Individual entry, free of charge.\n- Guardian consent needed if under 18.',
    '₹15,000 (Sample)',
    '[{"place":"1st","reward":"₹9,000"},{"place":"2nd","reward":"₹4,000"},{"place":"3rd","reward":"₹2,000"}]'::jsonb,
    0,
    'lan',
    'HITEC City Community Arena, Hyderabad',
    32,
    now() - interval '2 days',
    now() + interval '25 days',
    now() + interval '27 days',
    now() + interval '27 days' + interval '6 hours',
    '20000000-0000-4000-8000-000000000003',
    true
  )
on conflict (slug) do nothing;

-- Sample Matches (Bracket + BR) — NO room passwords seeded in SQL
insert into public.matches (
  id, tournament_id, title, stage, round_number, match_number, map_name, mode, status,
  starts_at, team_a_id, team_b_id, team_a_score, team_b_score, winner_team_id, room_released, is_sample
)
values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Lobby Alpha — Match 1', 'Qualifiers', 1, 1, 'Erangel', 'squad', 'completed', now() - interval '2 days', null, null, null, null, null, false, true),
  ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', 'Lobby Alpha — Match 2', 'Grand Finals', 2, 1, 'Miramar', 'squad', 'scheduled', now() + interval '12 days', null, null, null, null, null, false, true),
  ('60000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000002', 'Semifinal A', 'Semifinals', 1, 1, 'Standoff', 'squad', 'completed', now() - interval '3 hours', '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 2, 1, '40000000-0000-4000-8000-000000000002', false, true),
  ('60000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000002', 'Semifinal B', 'Semifinals', 1, 2, 'Firing Range', 'squad', 'completed', now() - interval '2 hours', '40000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000004', 2, 0, '40000000-0000-4000-8000-000000000003', false, true),
  ('60000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000002', 'Grand Final', 'Finals', 2, 1, 'Raid', 'squad', 'live', now() + interval '1 hour', '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', null, null, null, false, true)
on conflict (id) do nothing;

-- Sample Scores (auto-computed via compute_score_totals trigger)
insert into public.scores (tournament_id, match_id, team_id, placement, kills, notes, is_sample)
values
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 1, 11, 'Sample match score', true),
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003', 2, 8, 'Sample match score', true),
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 3, 6, 'Sample match score', true),
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000004', 4, 5, 'Sample match score', true)
on conflict (match_id, team_id) do nothing;

-- Sample News
insert into public.news (slug, title, excerpt, body_md, category, published, published_at, is_sample)
values
  ('season-1-hyderabad-circuit-announced', 'Season 1 Hyderabad Circuit Announced [Sample]', 'Four minarets, four titles, zero entry fee. Registration opens for Hyderabad squads this week.', E'Charminar Arena opens its inaugural community season across BGMI, Call of Duty: Mobile, Free Fire MAX, and Farlight 84.\n\nAll tournaments are free to enter during Season 1. Approved captains will receive private room IDs and passwords strictly inside the My Matches portal.', 'Announcement', true, now() - interval '2 days', true),
  ('guardian-consent-and-fair-play-policy', 'Fair Play & Under-18 Guardian Consent [Sample]', 'How we verify players, keep phone numbers private, and protect competitive integrity.', E'Every lobby enforces strict unique-player and unique-in-game-ID constraints at the database layer. Phone numbers and emails are never displayed publicly.\n\nPlayers under 18 must check the parent or guardian consent declaration before registering.', 'Rules', true, now() - interval '5 days', true),
  ('lite-mode-low-end-android-update', 'Smooth 60fps Lite Mode for Phones [Sample]', 'Toggle off the 3D arena anytime while keeping live scores, brackets, and room IDs instant.', E'Charminar Arena detects device GPU capability automatically and lets players switch into Lite mode with one click from the header.', 'Platform', true, now() - interval '8 days', true)
on conflict (slug) do nothing;

-- Sample Gallery (procedural SVG posters inside /public/gallery)
insert into public.gallery (album_slug, album_title, tournament_id, title, caption, image_url, thumb_url, alt_text, sort_order, is_sample)
values
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000001', 'Night Crown Stage Concept', 'Stylised Charminar arena arch lighting study [Sample].', '/gallery/arch-night.svg', '/gallery/arch-night.svg', 'Stylised Charminar arch in night violet with brass lines and lac red glow', 1, true),
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000002', 'Crimson Minaret Beacon', 'COD:M elimination stage banner [Sample].', '/gallery/crimson-beacon.svg', '/gallery/crimson-beacon.svg', 'Geometric crimson minaret emblem over dark grid backdrop', 2, true),
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000003', 'Teal Drop Zone Poster', 'Free Fire MAX duo lobby key visual [Sample].', '/gallery/teal-drop.svg', '/gallery/teal-drop.svg', 'Teal diagonal arch motif representing Free Fire MAX circuit', 3, true),
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000004', 'Skyfall Vector Emblem', 'Farlight 84 solo blitz graphic [Sample].', '/gallery/skyfall-vector.svg', '/gallery/skyfall-vector.svg', 'Ivory and brass geometric horizon card for Farlight 84', 4, true)
on conflict do nothing;

-- Editable Page Content
insert into public.page_content (page_key, title, subtitle, body)
values
  ('home', 'CHARMINAR ARENA', 'HYDERABAD''S NIGHT CIRCUIT', '{"tagline":"Four minarets. Four titles. Zero entry fee.","cta_primary":"Register Squad","cta_secondary":"Explore Arena","how_to_join":["Create your verified account and set your in-game ID.","Pick an open BGMI, COD:M, Free Fire MAX, or Farlight 84 bracket.","Submit solo, duo, or squad details with rule acceptance.","Track approval and unlock encrypted room credentials inside My Matches."]}'::jsonb),
  ('contact', 'Contact the Desk', 'Questions about scrims, rules, LAN venues, or partnerships.', '{"venue_area":"Old City & Banjara Hills, Hyderabad, Telangana","email":"hello@charminararena.example","discord":"https://discord.com","instagram":"https://instagram.com","youtube":"https://youtube.com","hours":"10:00 AM – 10:00 PM IST"}'::jsonb)
on conflict (page_key) do nothing;
