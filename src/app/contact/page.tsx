import { MapPin, Clock, Mail } from "lucide-react";
import { getPageContent } from "@/lib/data";
import { isSafeExternalUrl } from "@/lib/utils";
import { SectionHeading } from "@/components/ui/arch-frame";
import { ContactForm } from "@/components/contact/contact-form";

export const metadata = { title: "Contact" };
export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const { content } = await getPageContent("contact");
  const body = (content?.body ?? {}) as {
    venue_area?: string;
    email?: string;
    discord?: string;
    instagram?: string;
    youtube?: string;
    hours?: string;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Operations Desk"
        title={content?.title ?? "Contact Us"}
        description={
          content?.subtitle ?? "Reach us for scrim coordination, disputes, or venue details."
        }
      />

      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ContactForm />
        </div>
        <aside className="lg:col-span-2 space-y-4">
          <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-teal mt-0.5 shrink-0" />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-brass">Venue Area</div>
                <div className="text-ivory">
                  {body.venue_area ?? "Old City & Banjara Hills, Hyderabad, Telangana"}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-brass mt-0.5 shrink-0" />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-brass">Support Hours</div>
                <div className="text-ivory">{body.hours ?? "10:00 AM – 10:00 PM IST"}</div>
              </div>
            </div>
            {body.email ? (
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-lac mt-0.5 shrink-0" />
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-brass">Desk Email</div>
                  <div className="text-ivory break-all">{body.email}</div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-brass">Social Channels</div>
            <div className="flex flex-col gap-2 text-sm">
              {[
                { label: "Discord", href: body.discord },
                { label: "Instagram", href: body.instagram },
                { label: "YouTube", href: body.youtube },
              ]
                .filter((x) => isSafeExternalUrl(x.href))
                .map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-brass/25 px-3 py-2 text-ivory hover:border-brass"
                  >
                    {s.label} ↗
                  </a>
                ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
