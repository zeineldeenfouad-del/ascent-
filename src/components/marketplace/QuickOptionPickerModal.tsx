import { useEffect, useRef, useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { ClothProductThumbnail } from '../ClothProductThumbnail';
import { localizeColorName, localizeProductTitle } from '../../lib/catalogLocalization';
import { getDistinctSizes, getInitialProductDetailSize } from '../../lib/cartSelection';
import { formatMoney, getTranslations } from '../../lib/i18n';
import type {
  CurrencyCode,
  FxRateSnapshot,
  LocaleCode,
  MarketplaceProduct,
} from '../../types/marketplace';
import { GARMENT_COLOR_PRESETS, resolveEditionForToneHex } from '../../types/studio';

interface QuickOptionPickerModalProps {
  product: MarketplaceProduct | null;
  mode: 'cart' | 'buy_now';
  initialColor?: string;
  currency: CurrencyCode;
  locale: LocaleCode;
  fx?: FxRateSnapshot | null;
  onClose: () => void;
  onConfirm: (selection: { size: string; color?: string }) => void;
}

export function QuickOptionPickerModal({
  product,
  mode,
  initialColor,
  currency,
  locale,
  fx,
  onClose,
  onConfirm,
}: QuickOptionPickerModalProps) {
  const t = getTranslations(locale);
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;
  const sizes = product ? getDistinctSizes(product) : [];
  const colors = product?.colors ?? [];

  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [showError, setShowError] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!product) return;
    setSelectedSize(getInitialProductDetailSize(product));
    setSelectedColor(initialColor || product.colors[0] || '');
    setShowError(false);
  }, [product, initialColor]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const localizedTitle = localizeProductTitle(product, locale);
  const matchedTonePreset = (() => {
    const raw = selectedColor.trim().toLowerCase();
    if (!raw) return undefined;
    return GARMENT_COLOR_PRESETS.find(
      (preset) =>
        raw === preset.id ||
        raw === preset.label.toLowerCase() ||
        raw.includes(preset.id) ||
        raw.includes(preset.label.toLowerCase()),
    );
  })();
  const resolvedToneHex = matchedTonePreset?.hex;
  const resolvedGarmentColor = resolvedToneHex
    ? resolveEditionForToneHex(resolvedToneHex, product.garmentColor ?? 'black')
    : selectedColor.toLowerCase().includes('white')
      ? 'white'
      : (product.garmentColor ?? 'black');

  const handleConfirm = () => {
    if (sizes.length > 1 && !selectedSize) {
      setShowError(true);
      return;
    }
    const finalSize = sizes.length === 1 ? sizes[0] : selectedSize;
    onConfirm({ size: finalSize, color: selectedColor || undefined });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#060A1F]/70 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-option-picker-title"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#232E66] dark:bg-[#0B1130]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5 dark:border-[#232E66]">
          <h2
            id="quick-option-picker-title"
            className="text-[15px] font-bold text-[#0F172A] dark:text-white"
          >
            {t.chooseOptionsTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#121A44] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4">
          {/* Product preview row */}
          <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 dark:border-[#232E66] dark:bg-[#060A1F]">
            <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#EFF6FF] dark:bg-[#121A44]">
              {product.garmentType ? (
                <ClothProductThumbnail
                  garment={product.garmentType}
                  color={resolvedGarmentColor}
                  toneHex={resolvedToneHex}
                  side="front"
                  className="h-full w-full"
                />
              ) : (
                <img
                  src={product.images[0]}
                  alt={localizedTitle}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {product.brand}
              </div>
              <div className="line-clamp-2 text-[14px] font-bold text-[#0F172A] dark:text-white">
                {localizedTitle}
              </div>
              <div className="mt-1 whitespace-nowrap font-mono-tabular text-[15px] font-extrabold text-[#0F172A] dark:text-white">
                {formatMoney(product.price, currency, fxOpts)}
              </div>
            </div>
          </div>

          {/* Color selector */}
          {colors.length > 0 && (
            <div>
              <div className="text-[13px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                {t.selectColor}:{' '}
                <span className="font-bold text-[#0F172A] dark:text-white">
                  {localizeColorName(selectedColor, locale)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {colors.map((c) => {
                  const active = selectedColor === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      aria-pressed={active}
                      className={`min-h-[44px] rounded-xl border px-3.5 text-[13px] font-semibold transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:bg-[#121A44] dark:text-[#60A5FA]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#060A1F] dark:text-[#E2E8F0]'
                      }`}
                    >
                      {localizeColorName(c, locale)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size selector */}
          {sizes.length > 0 && (
            <div>
              <div className="text-[13px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                {t.selectSize}
                {selectedSize ? (
                  <>
                    :{' '}
                    <span className="font-bold text-[#0F172A] dark:text-white">
                      {selectedSize}
                    </span>
                  </>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {sizes.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSelectedSize(sz);
                        setShowError(false);
                      }}
                      aria-pressed={active}
                      className={`min-h-[44px] min-w-[52px] rounded-xl border px-3.5 text-[13.5px] font-bold transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#060A1F] dark:text-[#E2E8F0]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
              {showError && (
                <p
                  role="alert"
                  className="mt-2 text-[12.5px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                >
                  {t.pleaseSelectSize}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center gap-2.5 border-t border-[#E2E8F0] px-4 py-3.5 dark:border-[#232E66]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-[13.5px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#232E66] dark:bg-[#060A1F] dark:text-[#E2E8F0] dark:hover:bg-[#121A44]"
          >
            {t.cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#1D4ED8]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{mode === 'buy_now' ? t.buyNow : t.addToCart}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
