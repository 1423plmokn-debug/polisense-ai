"use client";

import React, { useId } from "react";
import { ArrowLeft, Clock, Coins, FileText, ShieldCheck } from "lucide-react";
import { BentoCard, ElectricButton, IconOrb } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";

export interface StepFieldDetailsProps {
  outageHours: number;
  onChangeOutageHours: (hours: number) => void;
  ampPriceIqd: string;
  onChangeAmpPriceIqd: (val: string) => void;
  description: string;
  onChangeDescription: (val: string) => void;
  submitting: boolean;
  onBack: () => void;
  onSubmit: () => void;
}

/**
 * Step 2 of Citizen Field Portal: Outage hours slider, generator ampere price (IQD),
 * and citizen description before AI Vision submission.
 */
export function StepFieldDetails({
  outageHours,
  onChangeOutageHours,
  ampPriceIqd,
  onChangeAmpPriceIqd,
  description,
  onChangeDescription,
  submitting,
  onBack,
  onSubmit,
}: StepFieldDetailsProps) {
  const { locale, t } = useLocale();
  const sliderId = useId();
  const ampId = useId();
  const descId = useId();

  return (
    <div className="space-y-4 md:space-y-5">
      <BentoCard padding="md" glow="cobalt">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={sliderId}
              className="flex items-center gap-2 text-sm font-bold text-slate-ink"
            >
              <Clock className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <span>{t.routes.report.outageHours}</span>
            </label>
            <span className="rounded-full bg-sky-50 px-3 py-1 text-sm font-bold text-cobalt tabular-nums">
              {outageHours}{" "}
              {locale === "ar" ? "ساعة" : "hrs"}
            </span>
          </div>

          <input
            id={sliderId}
            type="range"
            min={0}
            max={24}
            step={1}
            value={outageHours}
            onChange={(e) => onChangeOutageHours(Number(e.target.value))}
            className="min-h-[44px] w-full cursor-pointer accent-cobalt"
          />

          <div className="flex justify-between text-[11px] font-medium text-slate-muted tabular-nums">
            <span>0 h</span>
            <span>12 h</span>
            <span>24 h</span>
          </div>
        </div>
      </BentoCard>

      <BentoCard padding="md">
        <div className="space-y-2.5">
          <label
            htmlFor={ampId}
            className="flex items-center gap-2 text-sm font-bold text-slate-ink"
          >
            <Coins className="h-4 w-4 text-sky-600" aria-hidden="true" />
            <span>{t.routes.report.generatorAmpPrice}</span>
          </label>
          <div className="relative flex items-center">
            <input
              id={ampId}
              type="number"
              min={0}
              step={500}
              inputMode="numeric"
              value={ampPriceIqd}
              onChange={(e) => onChangeAmpPriceIqd(e.target.value)}
              placeholder="15000"
              className="min-h-[44px] w-full rounded-2xl border border-ice-border bg-white/95 py-2.5 ps-4 pe-16 text-sm font-semibold text-slate-ink tabular-nums outline-none transition focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
            />
            <span className="pointer-events-none absolute end-4 text-xs font-bold text-cobalt">
              {locale === "ar" ? "د.ع" : "IQD"}
            </span>
          </div>
        </div>
      </BentoCard>

      <BentoCard
        padding="md"
        header={
          <div className="flex items-center gap-3">
            <IconOrb icon={<FileText className="h-5 w-5" />} variant="cyan" />
            <label
              htmlFor={descId}
              className="text-base font-bold text-slate-ink"
            >
              {t.routes.report.citizenDescription}
            </label>
          </div>
        }
      >
        <textarea
          id={descId}
          rows={4}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          placeholder={t.routes.report.descriptionPlaceholder}
          className="w-full rounded-2xl border border-ice-border bg-white/95 p-3.5 text-sm leading-relaxed text-slate-ink placeholder:text-slate-muted/80 outline-none transition focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
        />
      </BentoCard>

      <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
        <ElectricButton
          type="button"
          variant="secondary"
          size="lg"
          disabled={submitting}
          icon={<ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />}
          onClick={onBack}
          className="sm:w-40"
        >
          {t.routes.report.previousStep}
        </ElectricButton>

        <ElectricButton
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          loading={submitting}
          icon={<ShieldCheck className="h-4 w-4" />}
          onClick={onSubmit}
        >
          {t.routes.report.submitVerifyAi}
        </ElectricButton>
      </div>
    </div>
  );
}
