import { MapPin, Clock, Mail, ArrowUpRight } from "lucide-react";
import { getPageContent } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getSocialLinksPublic } from "@/lib/portal-data";
import { isSafeExternalUrl } from "@/lib/utils";
import { PageBanner } from "@/components/ui/page-banner";
import { ContactForm } from "@/components/contact/contact-form";

export const metadata = { title: "Contact" };
export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const { features } = await checkPageFeature("contact");
  const [{ content }, socialLinks] = await Promise.all([
    getPageContent("contact"),
    features.social ? getSocialLinksPublic() : Promise.resolve([]),
  ]);
  const body = (content?.body ?? {}) as {
    venue_area?: string;
    email?: string;
    discord?: string;
    instagram?: string;
    youtube?: string;
    hours?: string;
  };

  const unifiedChannels =
    socialLinks.length > 0
      ? socialLinks
          .filter((s) => isSafeExternalUrl(s.url))
          .map((s) => ({ id: s.id, label: s.label, handle: s.handle, href: s.url }))
      : [
          { id: "discord", label: "Discord", handle: "", href: body.discord },
          { id: "instagram", label: "Instagram", handle: "", href: body.instagram },
          { id: "youtube", label: "YouTube", handle: "", href: body.youtube },
        ].filter((x): x is { id: string; label: string; handle: string; href: string } =>
          isSafeExternalUrl(x.href),
        );

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Operations Desk"
        title={content?.title ?? "Contact Us"}
        description={
          content?.subtitle ?? "Reach us for scrim coordination, disputes, or venue details."
        }
      />
      <div className="arena-container space-y-10 py-10">

      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ContactForm />
        </div>
        <aside className="lg:col-span-2 space-y-4">
          <div className="panel-ds p-5 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-teal mt-0.5 shrink-0" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Venue Area
                </div>
                <div className="text-ivory">
                  {body.venue_area ?? "Old City & Banjara Hills, Hyderabad, Telangana"}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-brass mt-0.5 shrink-0" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Support Hours
                </div>
                <div className="text-ivory">{body.hours ?? "10:00 AM – 10:00 PM IST"}</div>
              </div>
            </div>
            {body.email ? (
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-lac mt-0.5 shrink-0" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-brass">
                    Desk Email
                  </div>
                  <div className="text-ivory break-all">{body.email}</div>
                </div>
              </div>
            ) : null}
          </div>

          {features.social ? (
            <div className="panel-ds p-5 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-brass">
                Official Social Channels
              </div>
              {unifiedChannels.length === 0 ? (
                <p className="text-xs text-ivory-muted">
                  No official social channels listed yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2 text-sm">
                  {unifiedChannels.map((s) => (
                    <a
                      key={s.id}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between border border-brass/25 bg-night px-3 py-2.5 text-ivory hover:border-brass transition-colors"
                    >
                      <span className="truncate">
                        <span className="font-semibold">{s.label}</span>
                        {s.handle ? (
                          <span className="ml-2 font-mono text-xs text-ivory-muted">{s.handle}</span>
                        ) : null}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-brass" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </aside>
      </div>
      </div>
    </div>
  );
}
