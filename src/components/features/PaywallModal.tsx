"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { AnalyzeResponseBody } from "@/app/api/analyze/route";
import { APP_CONFIG } from "@/config/app.config";
import { copy } from "@/config/copy";
import { trackMetric } from "@/lib/metrics";
import {
  buildWhatsAppOrderUrl,
  submitAccessOrPromoCode,
  type PartnerDiscountInfo,
  type PromoRedeemedInfo,
} from "@/lib/unlockClient";
import {
  Button,
  Callout,
  Input,
  Modal,
  cn,
  focusRing,
  tactileCardButton,
  tactileControlButton,
} from "@/components/ui";
import type { PredictionFormPayload } from "./PredictionForm";

export interface PaywallModalProps {
  open: boolean;
  onClose: () => void;
  payload: PredictionFormPayload;
  onSuccess: (
    result: AnalyzeResponseBody,
    activeCode: string,
    promoBanner?: PromoRedeemedInfo
  ) => void;
}

type SelectedPackageKey = "sekali_cek" | "strategi" | "barengan";

function QrisPlaceholder() {
  return (
    <div
      role="img"
      aria-label={copy.paywall.qrisAlt}
      className="mx-auto flex w-full max-w-xs flex-col items-center gap-2 rounded-card border-2 border-dashed border-line bg-surface-muted p-4 text-center"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 96 96"
        fill="none"
        className="size-20 text-fg"
      >
        <rect
          x="4"
          y="4"
          width="28"
          height="28"
          rx="4"
          stroke="currentColor"
          strokeWidth="4"
        />
        <rect x="12" y="12" width="12" height="12" rx="1" fill="currentColor" />
        <rect
          x="64"
          y="4"
          width="28"
          height="28"
          rx="4"
          stroke="currentColor"
          strokeWidth="4"
        />
        <rect x="72" y="12" width="12" height="12" rx="1" fill="currentColor" />
        <rect
          x="4"
          y="64"
          width="28"
          height="28"
          rx="4"
          stroke="currentColor"
          strokeWidth="4"
        />
        <rect x="12" y="72" width="12" height="12" rx="1" fill="currentColor" />
        <rect x="42" y="10" width="10" height="10" rx="1" fill="currentColor" />
        <rect x="42" y="28" width="10" height="10" rx="1" fill="currentColor" />
        <rect x="10" y="42" width="12" height="12" rx="1" fill="currentColor" />
        <rect x="30" y="42" width="12" height="12" rx="1" fill="currentColor" />
        <rect x="52" y="42" width="12" height="12" rx="1" fill="currentColor" />
        <rect x="74" y="42" width="12" height="12" rx="1" fill="currentColor" />
        <rect x="44" y="64" width="12" height="12" rx="1" fill="currentColor" />
        <rect x="66" y="64" width="20" height="10" rx="1" fill="currentColor" />
        <rect x="44" y="82" width="22" height="10" rx="1" fill="currentColor" />
        <rect x="74" y="80" width="12" height="12" rx="1" fill="currentColor" />
      </svg>
      <p className="text-sm font-semibold text-fg">
        {copy.paywall.qrisPlaceholderTitle}
      </p>
      <p className="text-xs text-fg-muted">
        {copy.paywall.qrisPlaceholderNote}
      </p>
    </div>
  );
}

export function PaywallModal({
  open,
  onClose,
  payload,
  onSuccess,
}: PaywallModalProps) {
  // Kode akses disimpan HANYA di React state (memori halaman), dilarang ke localStorage/sessionStorage
  const [selectedPkg, setSelectedPkg] =
    useState<SelectedPackageKey>("strategi");
  const [accessCode, setAccessCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(
    undefined
  );
  const [partnerDiscount, setPartnerDiscount] =
    useState<PartnerDiscountInfo | null>(null);

  function handleClose() {
    if (submitting) return;
    setErrorMessage(undefined);
    onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = accessCode.trim();
    if (!trimmed) {
      setErrorMessage(copy.paywall.codeRequired);
      return;
    }

    setSubmitting(true);
    setErrorMessage(undefined);
    setPartnerDiscount(null);

    const outcome = await submitAccessOrPromoCode({
      payload,
      rawCode: trimmed,
      mode: "simulate",
      tryRedeemFirst: true,
    });

    setSubmitting(false);

    if (outcome.kind === "error") {
      setErrorMessage(outcome.message);
      return;
    }

    if (outcome.kind === "partner_discount") {
      trackMetric("klik_promo_redeem");
      setPartnerDiscount(outcome.discount);
      return;
    }

    if (outcome.promoBanner) {
      trackMetric("klik_promo_redeem");
    }

    setAccessCode("");
    setErrorMessage(undefined);
    onSuccess(outcome.result, outcome.activeCode, outcome.promoBanner);
  }

  const isBetaMode = APP_CONFIG.paywall.isBetaMode;
  const modalTitle = isBetaMode
    ? copy.paywall.beta.modalTitle
    : copy.paywall.modalTitle;

  const activePkgItem =
    copy.packages.items.find((p) => p.key === selectedPkg) ??
    copy.packages.items[1];

  return (
    <Modal open={open} onClose={handleClose} title={modalTitle}>
      <div className="space-y-4">
        {isBetaMode ? (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-fg-muted">
              {copy.paywall.beta.intro}
            </p>
            <p className="text-sm font-medium text-fg">
              {copy.paywall.beta.step1}
            </p>
            <a
              href={APP_CONFIG.externalLinks.feedbackFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "inline-flex min-h-12 w-full items-center justify-center rounded-control border-2 border-line bg-brand px-5 py-2.5 text-center text-sm leading-snug font-bold text-brand-fg hover:bg-brand-hover sm:text-base",
                tactileCardButton,
                focusRing
              )}
            >
              {copy.paywall.beta.questionnaireButton}
            </a>
          </div>
        ) : (
          <>
            <p className="text-xs leading-relaxed font-medium text-fg-muted">
              {copy.packages.subtitle}
            </p>

            {/* Pilihan 3 Paket */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {copy.packages.items.map((pkg) => {
                const isSelected = pkg.key === selectedPkg;
                return (
                  <button
                    key={pkg.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedPkg(pkg.key)}
                    className={cn(
                      "flex flex-col justify-between gap-2 rounded-control border-2 p-3 text-left transition-all",
                      focusRing,
                      isSelected
                        ? "border-line bg-accent-yellow shadow-pill"
                        : "border-line bg-surface-warm hover:bg-surface-muted"
                    )}
                  >
                    <div className="space-y-1">
                      <span className="inline-block rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-bold text-fg">
                        {pkg.badge}
                      </span>
                      <p className="font-display text-sm font-bold text-fg">
                        {pkg.name}
                      </p>
                      <p className="font-display text-lg font-bold text-brand">
                        {pkg.priceLabel}
                      </p>
                    </div>
                    <p className="text-[11px] leading-relaxed text-fg-muted">
                      {pkg.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-sm font-medium text-fg">
                {copy.paywall.step1}
              </p>
              <QrisPlaceholder />
            </div>

            <Callout tone="info" title={copy.packages.deliveryTitle}>
              <p>{copy.packages.deliveryNotice}</p>
              <p className="mt-1 text-xs">
                <strong>{copy.packages.deliveryEstimateLabel}</strong>{" "}
                {APP_CONFIG.seller.deliveryEstimate} •{" "}
                <strong>{copy.packages.serviceHoursLabel}</strong>{" "}
                {APP_CONFIG.seller.serviceHours}
              </p>
              <Link
                href="/syarat"
                onClick={() => trackMetric("klik_syarat")}
                className={cn(
                  "mt-1.5 inline-flex font-bold text-brand underline",
                  focusRing
                )}
              >
                {copy.packages.syaratLinkLabel}
              </Link>
            </Callout>

            <div className="space-y-2">
              <p className="text-sm font-medium text-fg">
                {copy.paywall.step2}
              </p>
              <a
                href={buildWhatsAppOrderUrl({
                  packageName: activePkgItem.name,
                  priceLabel: activePkgItem.priceLabel,
                  partnerPromoCode: partnerDiscount?.promoCode,
                })}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackMetric("klik_wa")}
                className={cn(
                  "inline-flex min-h-11 w-full items-center justify-center rounded-control border-2 border-line bg-surface px-4 py-2 text-center text-sm font-bold text-fg hover:bg-surface-muted",
                  tactileControlButton,
                  focusRing
                )}
              >
                {copy.paywall.whatsappButton} ({activePkgItem.name})
              </a>
            </div>
          </>
        )}

        {/* Form Kode Akses / Kode Promo */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-3 border-t-2 border-line-soft pt-4"
        >
          <p className="text-sm font-medium text-fg">
            {isBetaMode ? copy.paywall.beta.step2 : copy.paywall.step3}
          </p>
          <Input
            label={copy.paywall.codeLabel}
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={copy.paywall.codePlaceholder}
            helperText={copy.paywall.codeHelper}
            value={accessCode}
            onChange={(e) => {
              setAccessCode(e.target.value);
              if (errorMessage) setErrorMessage(undefined);
            }}
            error={errorMessage}
            disabled={submitting}
            required
          />

          {partnerDiscount && (
            <div className="space-y-1.5 rounded-control border-2 border-line bg-surface-warm p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <strong className="font-bold text-fg">
                  {copy.premium.partnerDiscountTitle(
                    partnerDiscount.partnerName
                  )}
                </strong>
                <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-bold">
                  {copy.premium.partnerBadge}
                </span>
              </div>
              <p className="text-fg-muted">
                {copy.premium.partnerDiscountBody(
                  partnerDiscount.discountPriceIdr,
                  partnerDiscount.promoCode
                )}
              </p>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            variant={isBetaMode ? "secondary" : "primary"}
            fullWidth
            isLoading={submitting}
          >
            {submitting ? copy.paywall.submitting : copy.paywall.codeSubmit}
          </Button>
        </form>
      </div>
    </Modal>
  );
}
