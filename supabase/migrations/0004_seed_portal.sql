-- ============================================================================
-- CHARMINAR ARENA — Portal Upgrade Sample Seed (0004)
-- ============================================================================
-- Run AFTER 0003_esports_portal.sql. All sample entries use Charminar Arena
-- original branding. Replace or edit everything directly in /admin.

-- Seasons / Competitive Splits
insert into public.seasons (id, slug, name, description, start_date, end_date, is_active, sort_order, is_visible, publish_status, is_sample)
values
  ('b0000000-0000-4000-8000-000000000001', 'season-1-2026', 'Deccan Vanguard', 'Flagship Hyderabad competitive split spanning Qualifiers, Semifinals, and Grand Finals across four titles.', now() - interval '15 days', now() + interval '60 days', true, 1, true, 'published', true),
  ('b0000000-0000-4000-8000-000000000002', 'season-2-2027', 'Golconda Masters', 'Upcoming championship split featuring invited squads and open qualifiers.', now() + interval '70 days', now() + interval '150 days', false, 2, true, 'published', true)
on conflict (slug) do nothing;

-- Attach existing sample tournaments to Deccan Vanguard with cup/stage metadata
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Charminar Crown', stage_label = 'Qualifiers', is_featured = true, sort_order = 1 where id = '50000000-0000-4000-8000-000000000001';
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Crimson Arch Open', stage_label = 'Semifinals', is_featured = true, sort_order = 2 where id = '50000000-0000-4000-8000-000000000002';
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Emerald Drop Cup', stage_label = 'Qualifiers', is_featured = true, sort_order = 3 where id = '50000000-0000-4000-8000-000000000003';
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Skyfall Clash', stage_label = 'Finals', is_featured = false, sort_order = 4 where id = '50000000-0000-4000-8000-000000000004';

-- Announcement Hero Banners (Slider)
insert into public.home_banners (id, eyebrow, headline, subheadline, image_url, link_url, cta_label, cta_url, secondary_cta_label, secondary_cta_url, sort_order, is_visible, publish_status, is_sample)
values
  ('c0000000-0000-4000-8000-000000000001', 'HYDERABAD · FLAGSHIP OPEN', 'Rule Your Night Esports Arena', 'Four minarets. Four titles. Free entry across BGMI, COD:M, Free Fire MAX & Farlight 84.', '/art/hero-squad.jpg', '/tournaments', 'Register now', '/tournaments', 'Explore 3D Arena', '#3d', 1, true, 'published', true),
  ('c0000000-0000-4000-8000-000000000002', 'QUALIFIERS OPEN', 'Night Crown BGMI Cup', '16 Hyderabad squads battle across Erangel, Miramar & Sanhok. Sample announcement banner.', '/art/card-bgmi.jpg', '/tournaments/hyderabad-night-crown-bgmi-s1', 'Register now', '/register/hyderabad-night-crown-bgmi-s1', 'View Details', '/tournaments/hyderabad-night-crown-bgmi-s1', 2, true, 'published', true),
  ('c0000000-0000-4000-8000-000000000003', 'LIVE INVITATIONAL', 'Crimson Arch COD:M Finals', 'Best-of-3 Search & Destroy elimination bracket live tonight. Sample announcement banner.', '/art/card-codm.jpg', '/brackets', 'View Brackets', '/brackets', 'Latest Results', '#results', 3, true, 'published', true)
on conflict (id) do nothing;

-- Editable Home Sections Registry
insert into public.home_sections (section_key, eyebrow, title, subtitle, cta_label, cta_href, sort_order, is_visible, publish_status)
values
  ('hero', 'FLAGSHIP OPEN', 'Announcement Hero', 'Full-bleed banner slider with active tournament cards.', 'Register now', '/tournaments', 1, true, 'published'),
  ('countdown', 'NEXT LOBBY LOCK', 'Next Tournament Countdown', 'Live IST countdown to the next scheduled drop.', 'Lock Slot', '/tournaments', 2, true, 'published'),
  ('partners', 'FEATURED ROSTERS', 'Partner Teams & Sponsors', 'Featured competing organizations and community supporters.', 'All Teams', '/teams', 3, true, 'published'),
  ('standings', 'ROAD TO FINALS', 'Season Points Standings', 'Switch events and game tabs to track cumulative championship points.', 'Full Leaderboards', '/leaderboards', 4, true, 'published'),
  ('results', 'MATCH CENTER', 'Latest Match Results', 'Filter by tournament, stage, and match to inspect placement and kills.', 'Brackets', '/brackets', 5, true, 'published'),
  ('series', 'COMPETITIVE ROADMAP', 'Splits & Tournament Stages', 'Qualifiers, Semifinals, and Grand Finals grouped by championship split.', 'All Tournaments', '/tournaments', 6, true, 'published'),
  ('games', 'FOUR MINARETS', 'Competitive Titles', 'Pick a game title to browse upcoming lobbies and rulesets.', 'Browse All', '/tournaments', 7, true, 'published'),
  ('media', 'HIGHLIGHTS & VODS', 'Media & Videos', 'Watch tournament replays and highlights filtered by game.', 'All Media', '/media', 8, true, 'published'),
  ('news', 'DISPATCHES', 'Latest News', 'Official announcements, rule updates, and platform patches.', 'All News', '/news', 9, true, 'published'),
  ('social', 'COMMUNITY FEED', 'Follow Charminar Arena', 'Latest updates across YouTube, Instagram, X, and Discord.', 'Contact Desk', '/contact', 10, true, 'published'),
  ('gallery', 'VISUAL ARCHIVE', 'Gallery Archive', 'Key art and stage posters from Deccan Vanguard.', 'Open Gallery', '/gallery', 11, true, 'published'),
  ('how_to_join', 'PROTOCOL', 'How To Join', 'Create an account, pick a lobby, submit your squad, and check My Matches.', null, null, 12, true, 'published'),
  ('contact', 'HYDERABAD ORGANIZERS', 'Hosting a College Scrim or LAN Final?', 'Contact the operations desk for custom brackets or venue support.', 'Contact Desk', '/contact', 13, true, 'published')
on conflict (section_key) do nothing;

-- Partner Teams & Sponsors
insert into public.partners (id, name, kind, badge_text, link_url, team_id, sort_order, is_visible, publish_status, is_sample)
values
  ('d0000000-0000-4000-8000-000000000001', 'Deccan Ronin', 'partner_team', 'DRN', '/teams/deccan-ronin', '40000000-0000-4000-8000-000000000001', 1, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000002', 'Charminar Vanguard', 'partner_team', 'CMV', '/teams/charminar-vanguard', '40000000-0000-4000-8000-000000000002', 2, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000003', 'Golconda Crimson', 'partner_team', 'GLC', '/teams/golconda-crimson', '40000000-0000-4000-8000-000000000003', 3, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000004', 'Pearl City Pulse', 'partner_team', 'PCP', '/teams/pearl-city-pulse', '40000000-0000-4000-8000-000000000004', 4, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000005', 'Old City LAN Hub [Sample]', 'sponsor', 'OCLH', '/contact', null, 5, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000006', 'Deccan Fiber Gaming [Sample]', 'sponsor', 'DFG', '/contact', null, 6, true, 'published', true)
on conflict (id) do nothing;

-- Season Standings (multi-event & multi-game tabs)
insert into public.season_standings (id, season_id, game_id, series_name, team_id, team_name, team_tag, season_points, matches_played, wins, kills, sort_order, is_visible, publish_status, is_sample)
values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Charminar Crown', '40000000-0000-4000-8000-000000000001', 'Deccan Ronin', 'DRN', 124, 6, 3, 44, 1, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Charminar Crown', '40000000-0000-4000-8000-000000000003', 'Golconda Crimson', 'GLC', 108, 6, 2, 37, 2, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'Crimson Arch Open', '40000000-0000-4000-8000-000000000002', 'Charminar Vanguard', 'CMV', 95, 5, 3, 31, 1, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'Emerald Drop Cup', '40000000-0000-4000-8000-000000000003', 'Golconda Crimson', 'GLC', 88, 4, 2, 29, 1, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'Skyfall Clash', '40000000-0000-4000-8000-000000000004', 'Pearl City Pulse', 'PCP', 82, 4, 2, 26, 1, true, 'published', true)
on conflict (id) do nothing;

-- Media Videos (valid YouTube URLs — replace with your own channel videos in /admin!)
insert into public.media_videos (id, title, description, youtube_url, youtube_video_id, game_id, tournament_id, category, published_at, sort_order, is_visible, publish_status, is_sample)
values
  ('f0000000-0000-4000-8000-000000000001', 'Deccan Vanguard Reveal Teaser [Sample Slot]', 'Replace this sample slot in Admin -> Media with your official Charminar Arena YouTube upload.', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'aqz-KE-bpKQ', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Highlights', now() - interval '2 days', 1, true, 'published', true),
  ('f0000000-0000-4000-8000-000000000002', 'COD:M Semifinals Replay Slot [Sample Slot]', 'Replace with your own Search & Destroy match VOD from YouTube.', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', '10000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', 'VOD', now() - interval '4 days', 2, true, 'published', true),
  ('f0000000-0000-4000-8000-000000000003', 'Free Fire MAX Highlights Slot [Sample Slot]', 'Replace with your official YouTube highlight reel.', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'M7lc1UVf-VE', '10000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003', 'Popular', now() - interval '6 days', 3, true, 'published', true)
on conflict (id) do nothing;

-- Social Links (editable in /admin)
insert into public.social_links (id, platform, label, handle, url, sort_order, is_visible, publish_status)
values
  ('f1000000-0000-4000-8000-000000000001', 'youtube', 'YouTube', '@CharminarArena', 'https://youtube.com', 1, true, 'published'),
  ('f1000000-0000-4000-8000-000000000002', 'instagram', 'Instagram', '@charminararena', 'https://instagram.com', 2, true, 'published'),
  ('f1000000-0000-4000-8000-000000000003', 'x', 'X (Twitter)', '@CharminarArena', 'https://x.com', 3, true, 'published'),
  ('f1000000-0000-4000-8000-000000000004', 'discord', 'Discord', 'Charminar Arena HQ', 'https://discord.com', 4, true, 'published')
on conflict (id) do nothing;

-- Featured Social Posts
insert into public.social_posts (id, platform, author_handle, caption, image_url, post_url, posted_at, sort_order, is_visible, publish_status, is_sample)
values
  ('f2000000-0000-4000-8000-000000000001', 'instagram', '@charminararena', 'Deccan Vanguard Hyderabad registrations are live! Free entry across all 4 minarets. [Sample Post]', '/art/card-bgmi.jpg', 'https://instagram.com', now() - interval '1 day', 1, true, 'published', true),
  ('f2000000-0000-4000-8000-000000000002', 'x', '@CharminarArena', 'Match lobby rooms unlock exclusively inside My Matches after admin approval. Fair play first. [Sample Post]', '/art/card-codm.jpg', 'https://x.com', now() - interval '2 days', 2, true, 'published', true),
  ('f2000000-0000-4000-8000-000000000003', 'youtube', '@CharminarArena', 'Subscribe for full Grand Finals live streams, highlight cuts, and MVP breakdowns. [Sample Post]', '/art/card-ffmax.jpg', 'https://youtube.com', now() - interval '3 days', 3, true, 'published', true)
on conflict (id) do nothing;

-- CMS Navigation & Footer Links
insert into public.site_navigation (id, location, label, href, sort_order, is_visible, publish_status)
values
  ('f3000000-0000-4000-8000-000000000001', 'header', 'Home', '/', 1, true, 'published'),
  ('f3000000-0000-4000-8000-000000000002', 'header', 'Tournaments', '/tournaments', 2, true, 'published'),
  ('f3000000-0000-4000-8000-000000000003', 'header', 'Leaderboards', '/leaderboards', 3, true, 'published'),
  ('f3000000-0000-4000-8000-000000000004', 'header', 'Brackets', '/brackets', 4, true, 'published'),
  ('f3000000-0000-4000-8000-000000000005', 'header', 'Teams', '/teams', 5, true, 'published'),
  ('f3000000-0000-4000-8000-000000000006', 'header', 'Players', '/players', 6, true, 'published'),
  ('f3000000-0000-4000-8000-000000000007', 'header', 'Media', '/media', 7, true, 'published'),
  ('f3000000-0000-4000-8000-000000000008', 'header', 'News', '/news', 8, true, 'published'),
  ('f3000000-0000-4000-8000-000000000009', 'footer_arena', 'Tournaments', '/tournaments', 1, true, 'published'),
  ('f3000000-0000-4000-8000-000000000010', 'footer_arena', 'Leaderboards', '/leaderboards', 2, true, 'published'),
  ('f3000000-0000-4000-8000-000000000011', 'footer_arena', 'Brackets', '/brackets', 3, true, 'published'),
  ('f3000000-0000-4000-8000-000000000012', 'footer_arena', 'Schedule (IST)', '/schedule', 4, true, 'published'),
  ('f3000000-0000-4000-8000-000000000013', 'footer_arena', 'Teams & Players', '/teams', 5, true, 'published'),
  ('f3000000-0000-4000-8000-000000000014', 'footer_arena', 'Media & Videos', '/media', 6, true, 'published'),
  ('f3000000-0000-4000-8000-000000000015', 'footer_legal', 'Privacy Policy', '/privacy', 1, true, 'published'),
  ('f3000000-0000-4000-8000-000000000016', 'footer_legal', 'Terms of Service', '/terms', 2, true, 'published'),
  ('f3000000-0000-4000-8000-000000000017', 'footer_legal', 'Cookie Policy', '/cookies', 3, true, 'published'),
  ('f3000000-0000-4000-8000-000000000018', 'footer_legal', 'Contact', '/contact', 4, true, 'published')
on conflict (id) do nothing;

-- CMS Legal Pages
insert into public.legal_pages (slug, title, subtitle, body_md, effective_date, sort_order, is_visible, publish_status)
values
  ('privacy', 'Privacy Policy', 'How Charminar Arena protects personal data, minor participants, and room credentials.', E'### 1. Data We Collect\nWe use Clerk for authentication and never store or handle account passwords ourselves. Tournament registration collects team name, in-game names, in-game IDs, and captain phone strictly for lobby verification.\n\n### 2. Strictly Private Fields\nPhone numbers, emails, and guardian names are never displayed publicly. Room passwords are encrypted at rest using AES-256-GCM and decrypted solely for approved participants after release.\n\n### 3. Players Under 18\nParticipants under 18 must declare minor status and provide parent or guardian consent before registering.\n\n### 4. Data Rights\nSigned-in users can submit a deletion and anonymization request anytime on this page.', '2026-12-01', 1, true, 'published'),
  ('terms', 'Terms of Service', 'Rules for fair participation on Charminar Arena.', E'### 1. Eligibility & Conduct\nCharminar Arena hosts community esports competitions near Hyderabad. Cheating, emulators (where banned), account sharing, harassment, or exploiting bugs results in immediate disqualification.\n\n### 2. Registration Integrity\nEach player and in-game ID may appear on only one active roster per tournament. Captains must ensure accurate details and guardian consent where required.\n\n### 3. Free Entry Events\nCurrent open tournaments carry free entry (₹0). No payment is collected by this platform.\n\n### 4. Independent Platform\nCharminar Arena is not affiliated with or endorsed by KRAFTON, Activision, Garena, or Farlight Games.', '2026-12-01', 2, true, 'published'),
  ('cookies', 'Cookie Policy', 'How essential cookies, preferences, and optional YouTube embeds behave.', E'### 1. Essential Cookies\nAuthentication sessions (via Clerk) and CSRF protection require essential cookies to keep your account secure. These cannot be disabled while signed in.\n\n### 2. Preference Storage\nYour device stores Lite/3D display mode, Music/SFX mute states, and cookie consent choices locally in your browser.\n\n### 3. Optional Media Embeds (YouTube)\nVideos use privacy-enhanced `youtube-nocookie.com` embeds. When YouTube embeds are toggled off in Cookie Settings, video cards display a static preview until you click to load.', '2026-12-01', 3, true, 'published')
on conflict (slug) do nothing;

-- Flag first news item as featured with tags
update public.news set is_featured = true, related_tags = array['deccan-vanguard','hyderabad','open'] where slug = 'season-1-hyderabad-circuit-announced';
update public.news set related_tags = array['rules','safety','fair-play'] where slug = 'guardian-consent-and-fair-play-policy';
update public.news set related_tags = array['platform','hyderabad'] where slug = 'lite-mode-low-end-android-update';
