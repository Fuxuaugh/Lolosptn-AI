"use client";

import { useMemo, useState } from "react";
import { copy } from "@/config/copy";
import type { CombinedChanceRange, SimulatorSummary } from "@/lib/prediction";
import {
  Callout,
  Select,
  Tabs,
  type SelectOption,
  type TabOption,
} from "@/components/ui";

export interface ChoiceSimulatorProps {
  hasPilihan2: boolean;
  simulator: SimulatorSummary;
}

type ReplaceSlot = "p2" | "p1";

const SLOT_TABS: readonly TabOption<ReplaceSlot>[] = [
  { value: "p2", label: copy.premium.simulator.replaceP2 },
  { value: "p1", label: copy.premium.simulator.replaceP1 },
];

function formatRangeText(range: CombinedChanceRange): string {
  const low = range.lower.toLocaleString("id-ID", {
    maximumFractionDigits: 1,
  });
  const high = range.upper.toLocaleString("id-ID", {
    maximumFractionDigits: 1,
  });
  if (!range.hasTwoChoices) {
    return copy.premium.simulator.singleValue(low);
  }
  return copy.premium.simulator.rangeValue(low, high);
}

export function ChoiceSimulator({
  hasPilihan2,
  simulator,
}: ChoiceSimulatorProps) {
  const [slotToReplace, setSlotToReplace] = useState<ReplaceSlot>("p2");
  const [selectedKode, setSelectedKode] = useState<string>(
    simulator.options[0]?.prodi.kode_prodi ?? ""
  );

  const altOptions: readonly SelectOption[] = useMemo(
    () =>
      simulator.options.map((opt) => ({
        value: opt.prodi.kode_prodi,
        label: `${opt.prodi.nama} (${opt.prodi.jenjang}) — ${opt.prodi.nama_ptn}`,
        description: `${Math.round(opt.prediction.probability)}%`,
      })),
    [simulator.options]
  );

  const activeOption = useMemo(
    () =>
      simulator.options.find(
        (opt) => opt.prodi.kode_prodi === selectedKode
      ) ?? simulator.options[0],
    [simulator.options, selectedKode]
  );

  const effectiveSlot: ReplaceSlot = hasPilihan2 ? slotToReplace : "p2";
  const nextRange = activeOption
    ? effectiveSlot === "p1"
      ? activeOption.replaceP1Range
      : activeOption.replaceP2Range
    : simulator.currentRange;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="font-display text-base font-bold text-fg sm:text-lg">
          {copy.premium.simulator.title}
        </h3>
        <p className="text-xs leading-relaxed font-medium text-fg-muted sm:text-sm">
          {copy.premium.simulator.subtitle}
        </p>
      </div>

      <Callout tone="warning" title={copy.premium.simulator.assumptionTitle}>
        <p>{copy.premium.simulator.assumptionBody}</p>
        <p className="mt-1.5 font-semibold">
          {copy.premium.simulator.noOrderChangeNote}
        </p>
        <p className="mt-1.5 text-xs">{copy.premium.simulator.juknis2027Note}</p>
      </Callout>

      {simulator.options.length === 0 ? (
        <p className="text-sm font-medium text-fg-muted">
          {copy.premium.simulator.emptyAlts}
        </p>
      ) : (
        <div className="space-y-4 rounded-control border-2 border-line bg-surface-warm p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
            {hasPilihan2 && (
              <div className="min-w-0 space-y-1.5 md:col-span-5">
                <p className="text-xs font-bold tracking-wide text-fg uppercase">
                  {copy.premium.simulator.slotModeLabel}
                </p>
                <Tabs
                  options={SLOT_TABS}
                  value={slotToReplace}
                  onChange={setSlotToReplace}
                  ariaLabel={copy.premium.simulator.slotModeLabel}
                />
              </div>
            )}

            <div
              className={
                hasPilihan2 ? "min-w-0 md:col-span-7" : "min-w-0 md:col-span-12"
              }
            >
              <Select
                label={copy.premium.simulator.selectAltLabel}
                options={altOptions}
                value={activeOption?.prodi.kode_prodi ?? ""}
                onChange={setSelectedKode}
              />
            </div>
          </div>

          {/* Perbandingan Rentang Sebelum vs Sesudah */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-control border-2 border-line bg-surface p-3.5">
              <p className="text-xs font-bold tracking-wide text-fg-muted uppercase">
                {copy.premium.simulator.beforeLabel}
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-fg tabular-nums">
                {formatRangeText(simulator.currentRange)}
              </p>
              {!simulator.currentRange.hasTwoChoices && (
                <p className="mt-0.5 text-xs text-fg-muted">
                  {copy.premium.simulator.singleChoiceNote}
                </p>
              )}
            </div>

            <div className="rounded-control border-2 border-line bg-ai-header/40 p-3.5">
              <p className="text-xs font-bold tracking-wide text-fg-muted uppercase">
                {copy.premium.simulator.afterLabel}
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-brand tabular-nums">
                {formatRangeText(nextRange)}
              </p>
              {activeOption && (
                <p className="mt-0.5 text-xs font-medium text-fg-muted">
                  {activeOption.prodi.nama} ({activeOption.prodi.jenjang}) —{" "}
                  {activeOption.prodi.nama_ptn}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
