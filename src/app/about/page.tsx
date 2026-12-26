import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Target, Trophy, Users } from "lucide-react";

function InstagramIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
import { getPageContent } from "@/lib/data";
import { getSocialLinksPublic } from "@/lib/portal-data";
import { isSafeExternalUrl } from "@/lib/utils";
import { PageBanner } from "@/components/ui/page-banner";

export const metadata = {
  title: "About Us",
  description:
    "Charminar Arena is built by players who love esports — a place to train, encourage players, compete together, and follow our Instagram page for updates.",
};
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [{ content }, socialLinks, contactRes] = await Promise.all([
    getPageContent("about"),
    getSocialLinksPublic(),
    getPageContent("contact"),
  ]);

  const body = (content?.body ?? {}) as {
    intro?: string;
    mission?: string;
    training_note?: string;
    founder_name?: string;
    founder_handle?: string;
    founder_profile_url?: string;
    instagram_url?: string;
    instagram_handle?: string;
  };

  const contactBody = (contactRes.content?.body ?? {}) as { instagram?: string };
  const igRow = socialLinks.find((s) => s.platform.toLowerCase() === "instagram");
  const rawIgUrl =
    body.instagram_url ||
    igRow?.url ||
    contactBody.instagram ||
    "https://www.instagram.com/charminararena";
  const instagramUrl = isSafeExternalUrl(rawIgUrl) ? rawIgUrl : "";
  const instagramHandle = body.instagram_handle || igRow?.handle || "@charminararena";
  const otherSocials = socialLinks.filter(
    (s) => s.platform.toLowerCase() !== "instagram" && isSafeExternalUrl(s.url),
  );
  const founderName = body.founder_name || "Ruthwik Goparaju";
  const founderHandle = body.founder_handle || "@ruthwik";
  const founderUrl =
    body.founder_profile_url && body.founder_profile_url.startsWith("/")
      ? body.founder_profile_url
      : "/players/ruthwik";

  const headline = content?.title || "About Us";
  const subtitle =
    content?.subtitle ||
    "Built by players who love competitive esports and want to help more players grow.";
  const intro =
    body.intro ||
    "We are players who are passionate about playing esports and want to encourage everyone who loves the game. Charminar Arena is a place where players can train, build confidence with their squad, and compete in friendly, well-run tournaments.";
  const mission =
    body.mission ||
    "Whether you are entering your first custom lobby or sharpening your team comms for brackets, we focus on fair play, clear schedules, and giving every player a space to improve.";
  const trainingNote =
    body.training_note ||
    "Practice in open scrims, test new lineups across active games, review match results on the leaderboards, and keep following our Instagram page for upcoming tournament drops and updates.";

  const pillars = [
    {
      icon: Target,
      title: "Train Here",
      text: "Drop into regular practice lobbies and active brackets to sharpen aim, rotations, and squad coordination.",
    },
    {
      icon: Users,
      title: "Players For Players",
      text: "Run by esports enthusiasts who encourage new and experienced players to step up and enjoy real competition.",
    },
    {
      icon: ShieldCheck,
      title: "Fair & Secure",
      text: "Verified sign-in, private encrypted room details, and clear rules keep every match clean and organized.",
    },
  ];

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Our Community"
        title={headline}
        description={subtitle}
      />

      <div className="arena-container py-10 space-y-8">
        <section className="ca-block bg-surface-card p-6 sm:p-8 space-y-5">
          <div className="inline-flex items-center gap-2 border border-line-strong bg-surface-stage px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#f0a02c]">
            <Trophy className="h-3.5 w-3.5" />
            Built By Esports Players
          </div>

          <p className="font-display text-lg sm:text-2xl leading-relaxed text-fg max-w-4xl">
            {intro}
          </p>

          <div className="grid gap-4 pt-2 md:grid-cols-2 text-sm text-fg-secondary leading-relaxed">
            <p>{mission}</p>
            <p>{trainingNote}</p>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {pillars.map(({ icon: Icon, title, text }) => (
            <div key={title} className="ca-block bg-surface-card p-6 space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center border-2 border-line-strong bg-surface-stage text-[#f0a02c]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-display text-lg uppercase text-fg">{title}</h2>
              <p className="text-sm text-fg-muted leading-relaxed">{text}</p>
            </div>
          ))}
        </section>

        <section className="ca-block bg-surface-card p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#f0a02c]">
              <Trophy className="h-3.5 w-3.5" />
              Founder
            </div>
            <h2 className="font-display text-2xl sm:text-3xl uppercase text-fg">
              {founderName}
            </h2>
            <p className="text-sm text-fg-muted">
              Founder of Charminar Arena · <span className="font-mono text-fg-secondary">{founderHandle}</span>
            </p>
          </div>
          <Link
            href={founderUrl}
            className="inline-flex h-11 shrink-0 items-center gap-2 border-2 border-line-strong bg-surface-elevated px-5 font-display text-xs font-bold uppercase tracking-[0.08em] text-fg transition-colors hover:border-[#f0a02c] hover:text-[#f0a02c]"
          >
            View Founder Profile
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </section>

        <section className="ca-block bg-surface-stage p-6 sm:p-8 text-fg-on-stage space-y-5">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f0a02c]">
                <InstagramIcon className="h-4 w-4" />
                Stay Updated
              </div>
              <h2 className="font-display text-2xl sm:text-3xl uppercase text-fg-on-stage">
                Follow Our Instagram Page For Updates
              </h2>
              <p className="text-sm text-fg-on-stage-muted leading-relaxed">
                Get tournament announcements, scrim slots, room reminders, highlights, and
                community updates straight from our Instagram page.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              {instagramUrl ? (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center gap-2 border-2 border-[#f0a02c] bg-[#f0a02c] px-6 font-display text-xs font-black uppercase tracking-[0.08em] text-[#0a0a0a] transition-colors hover:bg-[#f8bf59]"
                >
                  <InstagramIcon className="h-4 w-4" />
                  {instagramHandle ? `Follow ${instagramHandle}` : "Follow on Instagram"}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              ) : null}
              <Link
                href="/tournaments"
                className="inline-flex h-12 items-center gap-2 border-2 border-fg-on-stage px-6 font-display text-xs font-bold uppercase tracking-[0.08em] text-fg-on-stage transition-colors hover:bg-fg-on-stage hover:text-[#0a0a0a]"
              >
                Browse Tournaments
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {otherSocials.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-fg-on-stage-muted">
                More Socials
              </span>
              {otherSocials.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 border border-white/25 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-fg-on-stage hover:border-[#f0a02c] hover:text-[#f0a02c]"
                >
                  {s.label}
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              ))}
            </div>
          ) : null}
        </section>

        <section className="flex flex-wrap items-center gap-3 pt-2">
          <Link href="/tournaments" className="ca-block-btn text-xs">
            Register For A Tournament
          </Link>
          <Link
            href="/schedule"
            className="inline-flex h-11 items-center border-2 border-line-strong bg-surface-card px-5 font-display text-xs font-bold uppercase tracking-[0.08em] text-fg transition-colors hover:bg-surface-elevated"
          >
            View Schedule
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-11 items-center border-2 border-line bg-surface-card px-5 font-display text-xs font-bold uppercase tracking-[0.08em] text-fg-secondary transition-colors hover:border-line-strong hover:text-fg"
          >
            Contact Us
          </Link>
        </section>
      </div>
    </div>
  );
}
