"use client";

import { useMemo, useState } from "react";
import { APP_CONFIG, type Jalur } from "@/config/app.config";
import { copy } from "@/config/copy";
import type { TrenPeminat } from "@/lib/dataset";
import type {
  PremiumAlternativeRecommendation,
  TargetScoreResult,
} from "@/lib/prediction";
import {
  Badge,
  Callout,
  Select,
  Tabs,
  type SelectOption,
  type TabOption,
} from "@/components/ui";

export interface PremiumTableProps {
  jalur: Jalur;
  items: readonly PremiumAlternativeRecommendation[];
}

type TargetProbKey = "60" | "75" | "90";

const TARGET_PROB_TABS: readonly TabOption<TargetProbKey>[] = [
  { value: "60", label: "60%" },
  { value: "75", label: "75%" },
  { value: "90", label: "90%" },
];

function formatPercent(value: number): string {
  return String(Math.round(value));
}

function formatTrendLabel(trend: TrenPeminat | null): string {
  if (!trend) return copy.premium.table.trendEmpty;
  if (trend.persen < 0) {
    return copy.premium.table.trendDown(
      trend.persen,
      trend.tahun_awal,
      trend.tahun_akhir
    );
  }
  if (trend.persen > 0) {
    return copy.premium.table.trendUp(
      trend.persen,
      trend.tahun_awal,
      trend.tahun_akhir
    );
  }
  return copy.premium.table.trendFlat(trend.tahun_awal, trend.tahun_akhir);
}

function getTargetForProb(
  targets: readonly TargetScoreResult[],
  prob: number
): TargetScoreResult | null {
  return targets.find((t) => t.targetProbability === prob) ?? null;
}

function renderTargetSummary(target: TargetScoreResult | null): {
  main: string;
  note: string | null;
} {
  if (!target) return { main: "—", note: null };
  let main: string;
  if (target.isOutOfScale) {
    main = copy.premium.table.outOfScale;
  } else if (target.gap === 0) {
    main = copy.premium.table.alreadyMet(
      target.requiredScore.toLocaleString("id-ID", {
        maximumFractionDigits: 1,
      })
    );
  } else {
    main = copy.premium.table.needMore(
      target.requiredScore.toLocaleString("id-ID", {
        maximumFractionDigits: 1,
      }),
      target.gap.toLocaleString("id-ID", { maximumFractionDigits: 1 })
    );
  }

  let note: string | null = null;
  if (target.acuanDibatasi === "atas") {
    note = copy.premium.table.clampHigh(APP_CONFIG.acuanClamp.snbt.max);
  } else if (target.acuanDibatasi === "bawah") {
    note = copy.premium.table.clampLow(APP_CONFIG.acuanClamp.snbt.min);
  }

  return { main, note };
}

export function PremiumTable({ jalur, items }: PremiumTableProps) {
  const [selectedKota, setSelectedKota] = useState<string>("");
  const [selectedPtn, setSelectedPtn] = useState<string>("");
  const [selectedTargetProb, setSelectedTargetProb] =
    useState<TargetProbKey>("75");

  const kotaOptions: readonly SelectOption[] = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.prodi.kota) set.add(item.prodi.kota);
    }
    return [
      { value: "", label: copy.premium.table.filterKotaAll },
      ...Array.from(set)
        .sort((a, b) => a.localeCompare(b, "id"))
        .map((k) => ({ value: k, label: k })),
    ];
  }, [items]);

  const ptnOptions: readonly SelectOption[] = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (selectedKota && item.prodi.kota !== selectedKota) continue;
      set.add(item.prodi.nama_ptn);
    }
    return [
      { value: "", label: copy.premium.table.filterPtnAll },
      ...Array.from(set)
        .sort((a, b) => a.localeCompare(b, "id"))
        .map((p) => ({ value: p, label: p })),
    ];
  }, [items, selectedKota]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (selectedKota && item.prodi.kota !== selectedKota) return false;
      if (selectedPtn && item.prodi.nama_ptn !== selectedPtn) return false;
      return true;
    });
  }, [items, selectedKota, selectedPtn]);

  const targetProbNum = Number(selectedTargetProb);

  if (items.length === 0) {
    return (
      <p className="text-sm font-medium text-fg-muted">
        {copy.premium.table.emptyAll}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="font-display text-base font-bold text-fg sm:text-lg">
          {copy.premium.table.title}
        </h3>
        <p className="text-xs leading-relaxed font-medium text-fg-muted sm:text-sm">
          {copy.premium.table.subtitle}
        </p>
      </div>

      {jalur === "snbp" && (
        <Callout tone="info">
          <p>{copy.premium.table.snbpNote}</p>
        </Callout>
      )}

      {/* Filter Kota, PTN, & Pilihan Tingkat Target (SNBT) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
        <div className="min-w-0 md:col-span-4">
          <Select
            label={copy.premium.table.filterKotaLabel}
            options={kotaOptions}
            value={selectedKota}
            onChange={(val) => {
              setSelectedKota(val);
              setSelectedPtn("");
            }}
          />
        </div>
        <div className="min-w-0 md:col-span-4">
          <Select
            label={copy.premium.table.filterPtnLabel}
            options={ptnOptions}
            value={selectedPtn}
            onChange={setSelectedPtn}
          />
        </div>
        {jalur === "snbt" && (
          <div className="min-w-0 space-y-1.5 md:col-span-4">
            <p className="text-xs font-bold tracking-wide text-fg uppercase">
              {copy.premium.table.targetProbLabel}
            </p>
            <Tabs
              options={TARGET_PROB_TABS}
              value={selectedTargetProb}
              onChange={setSelectedTargetProb}
              ariaLabel={copy.premium.table.targetProbLabel}
            />
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-control border-2 border-line bg-surface-warm p-4 text-sm font-medium text-fg-muted">
          {copy.premium.table.emptyFilter}
        </p>
      ) : (
        <>
          {/* Tampilan Kartu Mobile (< md, 390px tanpa overflow) */}
          <ul className="flex flex-col gap-3 md:hidden">
            {filtered.map(({ prodi, prediction, targets, trend }) => {
              const tObj =
                jalur === "snbt"
                  ? renderTargetSummary(getTargetForProb(targets, targetProbNum))
                  : null;
              return (
                <li
                  key={prodi.kode_prodi}
                  className="space-y-2.5 rounded-control border-2 border-line bg-surface-warm p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm leading-snug font-bold text-fg">
                        {prodi.nama} ({prodi.jenjang})
                      </p>
                      <p className="mt-0.5 break-words text-xs font-medium text-fg-muted">
                        {prodi.nama_ptn}
                        {prodi.kota ? ` • ${prodi.kota}` : ""}
                      </p>
                    </div>
                    <Badge
                      status={prediction.status}
                      size="sm"
                      className="shrink-0"
                    />
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line-soft pt-2 text-xs">
                    <p className="font-bold text-fg tabular-nums">
                      {copy.hasil.peluangLabel}:{" "}
                      <span className="font-display text-sm">
                        {copy.hasil.peluang(
                          formatPercent(prediction.probability)
                        )}
                      </span>{" "}
                      <span className="font-medium text-fg-muted">
                        ({formatPercent(prediction.pLow)}–
                        {formatPercent(prediction.pHigh)}%)
                      </span>
                    </p>
                    <p className="font-medium text-fg-muted tabular-nums">
                      {copy.paywall.refScoreShort(
                        jalur,
                        prediction.referenceScore
                      )}
                    </p>
                  </div>

                  {tObj && (
                    <div className="rounded-lg border border-line bg-surface px-2.5 py-2 text-xs">
                      <p className="font-bold text-fg tabular-nums">
                        {copy.premium.table.colTarget(targetProbNum)}:{" "}
                        {tObj.main}
                      </p>
                      {tObj.note && (
                        <p className="mt-0.5 text-[11px] text-fg-muted">
                          {tObj.note}
                        </p>
                      )}
                    </div>
                  )}

                  <p className="inline-block rounded-md border border-line-soft bg-surface px-2 py-0.5 text-[11px] font-semibold text-fg-muted">
                    {formatTrendLabel(trend)}
                  </p>
                </li>
              );
            })}
          </ul>

          {/* Tampilan Tabel Desktop (md+) */}
          <div className="hidden overflow-x-auto rounded-control border-2 border-line md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-line bg-surface-muted text-fg">
                  <th scope="col" className="px-3.5 py-2.5 font-display font-bold">
                    {copy.premium.table.colProdi}
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 font-display font-bold whitespace-nowrap"
                  >
                    {copy.premium.table.colPeluang}
                  </th>
                  {jalur === "snbt" && (
                    <th
                      scope="col"
                      className="px-3.5 py-2.5 font-display font-bold whitespace-nowrap"
                    >
                      {copy.premium.table.colTarget(targetProbNum)}
                    </th>
                  )}
                  <th scope="col" className="px-3.5 py-2.5 font-display font-bold">
                    {copy.premium.table.colTren}
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-display font-bold">
                    {copy.premium.table.colStatus}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft bg-surface">
                {filtered.map(({ prodi, prediction, targets, trend }) => {
                  const tObj =
                    jalur === "snbt"
                      ? renderTargetSummary(
                          getTargetForProb(targets, targetProbNum)
                        )
                      : null;
                  return (
                    <tr key={prodi.kode_prodi} className="align-top">
                      <td className="px-3.5 py-3">
                        <p className="font-bold text-fg">
                          {prodi.nama} ({prodi.jenjang})
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-fg-muted">
                          {prodi.nama_ptn}
                          {prodi.kota ? ` • ${prodi.kota}` : ""}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap tabular-nums">
                        <p className="font-display text-sm font-bold text-fg">
                          {copy.hasil.peluang(
                            formatPercent(prediction.probability)
                          )}
                        </p>
                        <p className="text-[11px] text-fg-muted">
                          {formatPercent(prediction.pLow)}–
                          {formatPercent(prediction.pHigh)}% •{" "}
                          {copy.paywall.refScoreShort(
                            jalur,
                            prediction.referenceScore
                          )}
                        </p>
                      </td>
                      {jalur === "snbt" && tObj && (
                        <td className="px-3.5 py-3 tabular-nums">
                          <p className="font-bold text-fg">{tObj.main}</p>
                          {tObj.note && (
                            <p className="mt-0.5 text-[11px] text-fg-muted">
                              {tObj.note}
                            </p>
                          )}
                        </td>
                      )}
                      <td className="px-3.5 py-3 text-fg-muted">
                        {formatTrendLabel(trend)}
                      </td>
                      <td className="px-3.5 py-3">
                        <Badge status={prediction.status} size="sm" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
