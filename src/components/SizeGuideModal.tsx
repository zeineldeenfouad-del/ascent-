import { useState } from 'react';
import { Check, Ruler, X } from 'lucide-react';
import {
  getGarmentMeta,
  SIZE_MEASUREMENTS,
  type GarmentSize,
  type GarmentType,
} from '../types/studio';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface SizeGuideModalProps {
  locale?: LocaleCode;
  open: boolean;
  garment: GarmentType;
  currentSize: GarmentSize;
  onSelectSize: (size: GarmentSize) => void;
  onClose: () => void;
}

export function SizeGuideModal({
  locale = 'en',
  open,
  garment,
  currentSize,
  onSelectSize,
  onClose,
}: SizeGuideModalProps) {
  const tr = phrasesFor(locale);
  const [unit, setUnit] = useState<'in' | 'cm'>('in');

  if (!open) return null;

  const meta = getGarmentMeta(garment);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Atelier Size and Measurement Guide')}
      className="fixed inset-0 z-50 bg-[#060A1F]/88 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl overflow-hidden text-[#F3F1FF]"
      >
        <div className="px-5 py-4 bg-[#060A1F] border-b border-[#232E66] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#121A44] border border-[#A855F7]/50 flex items-center justify-center text-[#C084FC]">
              <Ruler className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                {tr('Size & Fit Specifications')}
              </h2>
              <p className="text-[11px] text-[#A7B0D6]">
                {meta.label} · {meta.fitGuide}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 rounded-lg bg-[#0B1130] border border-[#232E66] text-xs font-mono-tabular">
              {(['in', 'cm'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-2.5 py-1 rounded-md font-semibold uppercase cursor-pointer ${
                    unit === u
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Close size chart')}
              className="p-1.5 text-[#A7B0D6] hover:text-[#F3F1FF] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#232E66] text-[#C084FC] font-mono-tabular uppercase text-[11px]">
                <th className="py-2.5 pr-3">{tr('Size')}</th>
                <th className="py-2.5 px-3">{tr('Chest')}</th>
                <th className="py-2.5 px-3">{tr('Shoulder')}</th>
                <th className="py-2.5 px-3">{tr('Length')}</th>
                <th className="py-2.5 px-3">{tr('Waist')}</th>
                <th className="py-2.5 pl-3 text-right">{tr('Select')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232E66]/60 font-mono-tabular">
              {SIZE_MEASUREMENTS.map((row) => {
                const active = currentSize === row.size;
                return (
                  <tr
                    key={row.size}
                    onClick={() => {
                      onSelectSize(row.size);
                      onClose();
                    }}
                    className={`cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#9333EA]/20 text-[#F3F1FF]'
                        : 'hover:bg-[#121A44] text-[#E2DDFF]'
                    }`}
                  >
                    <td className="py-3 pr-3 font-bold text-[#C084FC]">{row.size}</td>
                    <td className="py-3 px-3">{unit === 'in' ? row.chestIn : row.chestCm}</td>
                    <td className="py-3 px-3">{unit === 'in' ? row.shoulderIn : row.shoulderCm}</td>
                    <td className="py-3 px-3">{unit === 'in' ? row.lengthIn : row.lengthCm}</td>
                    <td className="py-3 px-3">{unit === 'in' ? row.waistIn : row.waistCm}</td>
                    <td className="py-3 pl-3 text-right font-sans">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                          active
                            ? 'bg-[#9333EA] text-white'
                            : 'bg-[#060A1F] border border-[#232E66] text-[#A7B0D6]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {active ? tr('Selected') : tr('Apply')}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p className="mt-4 text-[11px] text-[#A7B0D6]">
            {tr('Tap any row to apply that tailored proportion scale directly onto the live 3D garment.')}
          </p>
        </div>
      </div>
    </div>
  );
}
