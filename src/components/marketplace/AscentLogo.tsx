export const EXACT_ASCENT_LOGO_SRC = '/assets/aistudio/Crowned_Ascent_Shop_Logo_e30a3a7b.png';

export function AscentLogo({
  compact = false,
  lightText: _lightText = true,
  slogan,
  wordmarkClass: _wordmarkClass = '',
  sizeClass,
}: {
  compact?: boolean;
  lightText?: boolean;
  slogan?: string;
  /** Kept for backwards-compatible caller signatures. */
  wordmarkClass?: string;
  /** Optional explicit height/width Tailwind classes for layout placement. */
  sizeClass?: string;
}) {
  const heightClass = sizeClass ?? (compact ? 'h-11 sm:h-12' : 'h-14 sm:h-16');

  return (
    <span className="inline-flex items-center shrink-0 select-none">
      <img
        src={EXACT_ASCENT_LOGO_SRC}
        alt={slogan ? `Ascent Shop — ${slogan}` : 'Ascent Shop — Wear Your Style.'}
        width={1536}
        height={1024}
        draggable={false}
        className={`block w-auto object-contain ${heightClass}`}
      />
    </span>
  );
}
