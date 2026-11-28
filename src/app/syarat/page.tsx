import type { Metadata } from "next";
import Link from "next/link";
import { APP_CONFIG } from "@/config/app.config";
import { copy } from "@/config/copy";
import { Card, cn, focusRing, tactileControlButton } from "@/components/ui";
import { Footer, Navbar } from "@/components/features";

export const metadata: Metadata = {
  title: copy.syarat.metaTitle,
  description: copy.syarat.metaDescription,
};

function interpolateSeller(text: string): string {
  return text
    .replace("[seller.name]", APP_CONFIG.seller.name)
    .replace("[seller.email]", APP_CONFIG.seller.email)
    .replace("[seller.whatsappDisplay]", APP_CONFIG.seller.whatsappDisplay)
    .replace("[seller.serviceHours]", APP_CONFIG.seller.serviceHours);
}

export default function SyaratPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeRoute="syarat" />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 focus:outline-none sm:px-6 sm:py-12 lg:px-8"
      >
        <div className="mb-6 space-y-2.5 sm:mb-8">
          <span className="inline-block rounded-lg border-2 border-line bg-accent-yellow px-3 py-1 font-display text-xs font-bold tracking-wider text-accent-yellow-fg shadow-pill">
            {copy.syarat.eyebrow}
          </span>
          <h1 className="font-display text-2xl font-bold tracking-tight text-fg sm:text-4xl">
            {copy.syarat.title}
          </h1>
          <p className="max-w-2xl text-sm font-medium text-fg-muted sm:text-base">
            {copy.syarat.subtitle}
          </p>
        </div>

        <div className="space-y-4">
          {copy.syarat.sections.map((section) => (
            <Card
              key={section.title}
              as="section"
              variant="flat"
              titleAs="h2"
              title={section.title}
            >
              {"items" in section ? (
                <ul className="space-y-1.5 text-sm leading-relaxed font-medium text-fg-muted">
                  {section.items.map((item) => (
                    <li key={item}>{interpolateSeller(item)}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm leading-relaxed font-medium text-fg-muted">
                  {section.body}
                </p>
              )}
            </Card>
          ))}
        </div>

        <div className="mt-8">
          <Link
            href="/kalkulator"
            className={cn(
              "inline-flex min-h-11 items-center justify-center rounded-control border-2 border-line bg-brand px-5 text-sm font-bold text-brand-fg hover:bg-brand-hover",
              tactileControlButton,
              focusRing
            )}
          >
            {copy.syarat.backToCalc}
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
