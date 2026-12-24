import { useState } from 'react';
import { Check, Flag, Hash, Shield, Sparkles, Trash2, User } from 'lucide-react';
import {
  JERSEY_CLUB_COUNTRY_PRESETS,
  normalizeClubOrCountry,
  normalizeJerseyNumber,
  normalizeJerseyPlayerName,
} from '../lib/jerseyKit';
import {
  isKitTextKind,
  NAME_TIER_LABELS,
  resolveCustomizationPricing,
} from '../lib/pricing';
import type { CustomizationPricingConfig } from '../types/marketplace';
import {
  GARMENT_COLOR_PRESETS,
  type DesignSide,
  type GarmentColor,
  type NameSizeTier,
  type PlacedDesign,
} from '../types/studio';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface JerseyKitCustomizerProps {
  locale?: LocaleCode;
  /** Shows a dollar amount in the shopper's currency. */
  money: (usd: number) => string;
  garment: 'football_jersey' | 'basketball_jersey';
  color: GarmentColor;
  fabricToneHex?: string;
  activeSide: DesignSide;
  layers: PlacedDesign[];
  selectedLayerId: string | null;
  onSelectColor: (color: GarmentColor) => void;
  onSelectDye: (hex: string | undefined, edition?: GarmentColor) => void;
  onSelectSide: (side: DesignSide) => void;
  onSelectLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onApplyPlayerName: (name: string, tier: NameSizeTier, side: DesignSide) => void;
  onApplyJerseyNumber: (num: string, tier: NameSizeTier, side: DesignSide) => void;
  onApplyClubCountry: (clubOrCountry: string, tier: NameSizeTier, side: DesignSide) => void;
  onApplyCompleteKit: (params: {
    playerName: string;
    jerseyNumber: string;
    clubCountry: string;
  }) => void;
  customizationPricing?: CustomizationPricingConfig;
}

const SIZE_TIERS: NameSizeTier[] = ['small', 'medium', 'large'];

export function JerseyKitCustomizer({
  locale = 'en',
  money,
  garment,
  color,
  fabricToneHex,
  activeSide,
  layers,
  selectedLayerId,
  onSelectColor,
  onSelectDye,
  onSelectSide,
  onSelectLayer,
  onDeleteLayer,
  onApplyPlayerName,
  onApplyJerseyNumber,
  onApplyClubCountry,
  onApplyCompleteKit,
  customizationPricing,
}: JerseyKitCustomizerProps) {
  const tr = phrasesFor(locale);
  const sport = garment === 'football_jersey' ? 'football' : 'basketball';
  const nameTierPrices = resolveCustomizationPricing(customizationPricing).nameTierPrices;

  const existingNameLayer = layers.find((l) => l.kind === 'custom_name');
  const existingNumberLayer = layers.find((l) => l.kind === 'jersey_number');
  const existingClubLayer = layers.find((l) => l.kind === 'jersey_club_country');

  const [playerName, setPlayerName] = useState(
    existingNameLayer?.customText || 'ASCENT',
  );
  const [nameTier, setNameTier] = useState<NameSizeTier>('medium');

  const [jerseyNumber, setJerseyNumber] = useState(
    existingNumberLayer?.customText || '10',
  );
  const [numberTier, setNumberTier] = useState<NameSizeTier>('large');

  const [clubCountry, setClubCountry] = useState(
    existingClubLayer?.customText ||
      (sport === 'football' ? 'Real Madrid' : 'Los Angeles'),
  );
  const [clubTier, setClubTier] = useState<NameSizeTier>('medium');
  const [kitError, setKitError] = useState<string | null>(null);

  const visiblePresets = JERSEY_CLUB_COUNTRY_PRESETS.filter(
    (p) => p.sport === sport || p.sport === 'both',
  );

  const kitLayers = layers.filter((l) => l.kind && isKitTextKind(l.kind));

  const formatKindBadge = (layer: PlacedDesign): string => {
    if (layer.kind === 'jersey_number') {
      return `#${layer.customText || layer.label || '10'}`;
    }
    if (layer.kind === 'jersey_club_country') {
      return `${tr('Club')} · ${layer.customText || layer.label || tr('Team')}`;
    }
    return `${tr('Name')} · ${layer.customText || layer.label || tr('PLAYER')}`;
  };

  const handleApplyNameClick = () => {
    const clean = normalizeJerseyPlayerName(playerName);
    if (!clean) {
      setKitError(tr('Enter a Player Name (letters or numbers) first.'));
      return;
    }
    setKitError(null);
    onApplyPlayerName(clean, nameTier, activeSide === 'front' ? 'back' : activeSide);
  };

  const handleApplyNumberClick = () => {
    const clean = normalizeJerseyNumber(jerseyNumber);
    if (!clean) {
      setKitError(tr('Enter a Jersey Number from 0 to 99.'));
      return;
    }
    setKitError(null);
    onApplyJerseyNumber(clean, numberTier, activeSide);
  };

  const handleApplyClubClick = (overrideClub?: string) => {
    const raw = overrideClub ?? clubCountry;
    if (overrideClub) setClubCountry(overrideClub);
    const clean = normalizeClubOrCountry(raw);
    if (!clean) {
      setKitError(tr('Select or enter a Club or Country name.'));
      return;
    }
    setKitError(null);
    onApplyClubCountry(clean, clubTier, 'front');
  };

  const handleCompleteKit = () => {
    const cleanName = normalizeJerseyPlayerName(playerName) || 'ASCENT';
    const cleanNumber = normalizeJerseyNumber(jerseyNumber) || '10';
    const cleanClub =
      normalizeClubOrCountry(clubCountry) ||
      (sport === 'football' ? 'REAL MADRID' : 'LOS ANGELES');
    setKitError(null);
    onApplyCompleteKit({
      playerName: cleanName,
      jerseyNumber: cleanNumber,
      clubCountry: cleanClub,
    });
  };

  return (
    <div className="space-y-3" data-testid="jersey-kit-customizer">
      {/* Strict Jersey Notice + Colorway / Side Switch */}
      <div className="p-2.5 rounded-xl bg-[#060A1F] border border-[#232E66] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] text-[#E2DDFF]">
          <Shield className="w-4 h-4 text-[#C084FC] shrink-0" />
          <span>
            {tr('Jersey Kit Mode: customize the name, number, and club / country only.')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['front', 'back'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSelectSide(s)}
              className={`px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg border capitalize cursor-pointer ${
                activeSide === s
                  ? 'bg-[#9333EA] text-white border-[#A855F7]'
                  : 'bg-[#0B1130] text-[#A7B0D6] border-[#232E66] hover:text-[#F3F1FF]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Kit Base Swatches + Placed Kit Layers */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
          <span className="text-[11px] text-[#A7B0D6] shrink-0">{tr('Kit Color')}:</span>
          {GARMENT_COLOR_PRESETS.map((preset) => {
            const active =
              (fabricToneHex ?? (color === 'white' ? '#F3F2EC' : '#15161A')).toLowerCase() ===
              preset.hex.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                title={tr(preset.label)}
                onClick={() => onSelectDye(preset.hex, preset.edition)}
                aria-label={tr('Kit color {v}', { v: tr(preset.label) })}
                className={`w-6 h-6 rounded-full border-2 shrink-0 cursor-pointer transition-transform ${
                  active
                    ? 'border-[#C084FC] scale-110 ring-2 ring-[#A855F7]/50'
                    : 'border-[#232E66] hover:scale-105'
                }`}
                style={{ backgroundColor: preset.hex }}
              />
            );
          })}
        </div>

        <button
          type="button"
          data-testid="apply-complete-kit-btn"
          onClick={handleCompleteKit}
          className="px-3 min-h-[32px] text-[11px] font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(168,85,247,0.3)]"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {tr('Apply Full Name · Number · Club Kit')}
        </button>
      </div>

      {/* Active Kit Layers Strip */}
      {kitLayers.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[10px] font-semibold text-[#A7B0D6] shrink-0">
            {tr('Active Kit')}:
          </span>
          {kitLayers.map((l) => {
            const active = l.id === selectedLayerId;
            return (
              <div
                key={l.id}
                className={`flex items-center gap-1 rounded-lg border pl-2 pr-1 min-h-[28px] shrink-0 ${
                  active
                    ? 'bg-[#9333EA] text-white border-[#C084FC]'
                    : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSide(l.side);
                    onSelectLayer(l.id);
                  }}
                  className="text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  {formatKindBadge(l)} ({l.side})
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteLayer(l.id)}
                  aria-label={tr('Remove {v}', { v: formatKindBadge(l) })}
                  className="p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {kitError && (
        <p className="text-xs text-red-400 bg-red-950/40 border border-red-800/60 rounded-lg px-2.5 py-1.5">
          {kitError}
        </p>
      )}

      {/* 3-Column Kit Controls: 1) Player Name, 2) Jersey Number, 3) Club / Country */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {/* 1. Player Name */}
        <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F3F1FF] inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#C084FC]" />
              {tr('1. Player Name')}
            </span>
            <span className="text-[10px] font-mono-tabular text-[#A7B0D6]">
              +{money(nameTierPrices[nameTier])}
            </span>
          </div>

          <input
            type="text"
            data-testid="kit-name-input"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={16}
            placeholder={tr('e.g. MESSI / JAMES')}
            className="w-full h-9 px-2.5 text-xs uppercase bg-[#0B1130] border border-[#232E66] focus:border-[#A855F7] rounded-lg text-[#F3F1FF] placeholder-[#6E77A8] outline-none"
          />

          <div className="flex items-center gap-1">
            {SIZE_TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setNameTier(tier)}
                className={`flex-1 min-h-[28px] text-[10px] font-semibold rounded-md border cursor-pointer ${
                  nameTier === tier
                    ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                    : 'bg-[#0B1130] text-[#A7B0D6] border-[#232E66]'
                }`}
              >
                {NAME_TIER_LABELS[tier][0]} ${nameTierPrices[tier]}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="apply-kit-name-btn"
            onClick={handleApplyNameClick}
            className="w-full min-h-[34px] px-3 text-xs font-semibold bg-[#121A44] hover:bg-[#9333EA] text-[#F3F1FF] border border-[#A855F7]/50 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            {tr('Apply Name (Back)')}
          </button>
        </div>

        {/* 2. Jersey Number */}
        <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F3F1FF] inline-flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-[#C084FC]" />
              {tr('2. Jersey Number')}
            </span>
            <span className="text-[10px] font-mono-tabular text-[#A7B0D6]">
              +{money(nameTierPrices[numberTier])}
            </span>
          </div>

          <input
            type="text"
            data-testid="kit-number-input"
            inputMode="numeric"
            value={jerseyNumber}
            onChange={(e) =>
              setJerseyNumber(e.target.value.replace(/\D/g, '').slice(0, 2))
            }
            maxLength={2}
            placeholder="0 - 99"
            className="w-full h-9 px-2.5 text-xs font-mono-tabular font-bold bg-[#0B1130] border border-[#232E66] focus:border-[#A855F7] rounded-lg text-[#F3F1FF] placeholder-[#6E77A8] outline-none"
          />

          <div className="flex items-center gap-1">
            {SIZE_TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setNumberTier(tier)}
                className={`flex-1 min-h-[28px] text-[10px] font-semibold rounded-md border cursor-pointer ${
                  numberTier === tier
                    ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                    : 'bg-[#0B1130] text-[#A7B0D6] border-[#232E66]'
                }`}
              >
                {NAME_TIER_LABELS[tier][0]} ${nameTierPrices[tier]}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="apply-kit-number-btn"
            onClick={handleApplyNumberClick}
            className="w-full min-h-[34px] px-3 text-xs font-semibold bg-[#121A44] hover:bg-[#9333EA] text-[#F3F1FF] border border-[#A855F7]/50 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            {tr('Apply Number')} ({activeSide === 'back' ? tr('Back') : tr('Front')})
          </button>
        </div>

        {/* 3. Club / Country */}
        <div className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F3F1FF] inline-flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-[#C084FC]" />
              {tr('3. Club / Country')}
            </span>
            <span className="text-[10px] font-mono-tabular text-[#A7B0D6]">
              +{money(nameTierPrices[clubTier])}
            </span>
          </div>

          <input
            type="text"
            data-testid="kit-club-input"
            value={clubCountry}
            onChange={(e) => setClubCountry(e.target.value)}
            maxLength={22}
            placeholder={tr('Club or Country name')}
            className="w-full h-9 px-2.5 text-xs uppercase bg-[#0B1130] border border-[#232E66] focus:border-[#A855F7] rounded-lg text-[#F3F1FF] placeholder-[#6E77A8] outline-none"
          />

          <div className="flex items-center gap-1">
            {SIZE_TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setClubTier(tier)}
                className={`flex-1 min-h-[28px] text-[10px] font-semibold rounded-md border cursor-pointer ${
                  clubTier === tier
                    ? 'bg-[#C084FC] text-[#060A1F] border-[#C084FC]'
                    : 'bg-[#0B1130] text-[#A7B0D6] border-[#232E66]'
                }`}
              >
                {NAME_TIER_LABELS[tier][0]} ${nameTierPrices[tier]}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="apply-kit-club-btn"
            onClick={() => handleApplyClubClick()}
            className="w-full min-h-[34px] px-3 text-xs font-semibold bg-[#121A44] hover:bg-[#9333EA] text-[#F3F1FF] border border-[#A855F7]/50 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            {tr('Apply Club / Country (Front)')}
          </button>
        </div>
      </div>

      {/* Club & National Team Quick Selector Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5 pb-1">
        <span className="text-[10px] font-semibold text-[#A7B0D6] shrink-0">
          {tr('Teams & Nations')}:
        </span>
        {visiblePresets.map((preset) => {
          const active =
            clubCountry.trim().toUpperCase() === preset.label.toUpperCase();
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyClubClick(preset.label)}
              className={`px-2.5 min-h-[28px] text-[11px] font-semibold rounded-lg border shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#9333EA] text-white border-[#C084FC]'
                  : 'bg-[#060A1F] text-[#E2DDFF] border-[#232E66] hover:border-[#A855F7]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: preset.accentHex }}
              />
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
