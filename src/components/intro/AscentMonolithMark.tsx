const EXACT_LOGO_SRC = '/assets/aistudio/Crowned_Ascent_Shop_Logo_e30a3a7b.png';

interface AscentMonolithMarkProps {
  /** True once the logo reveal act has begun. */
  revealed: boolean;
  /** Compact scale used during the editorial showcase act. */
  compact?: boolean;
}

/**
 * Displays the exact official ASCENT SHOP logo image with zero edits, filters,
 * cropping, or redrawing. Ambient lighting sits strictly behind the image.
 */
export function AscentMonolithMark({ revealed, compact = false }: AscentMonolithMarkProps) {
  return (
    <div
      className={`relative flex flex-col items-center justify-center transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        compact ? 'scale-[0.7] sm:scale-[0.74]' : 'scale-100'
      }`}
    >
      {/* Soft ambient glow strictly behind the untouched logo */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-x-12 -inset-y-8 rounded-full blur-3xl transition-opacity duration-1000 ${
          revealed ? 'opacity-80' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 38% 48%, rgba(59, 130, 246, 0.34), transparent 60%), radial-gradient(circle at 64% 52%, rgba(168, 85, 247, 0.30), transparent 60%)',
        }}
      />

      <div
        className={`relative w-[min(86vw,480px)] sm:w-[min(74vw,580px)] md:w-[min(68vw,640px)] transition-all duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          revealed
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-6 scale-95'
        }`}
      >
        <img
          src={EXACT_LOGO_SRC}
          alt="ASCENT SHOP — WEAR YOUR STYLE."
          width={1536}
          height={1024}
          draggable={false}
          className="block h-auto w-full object-contain select-none"
        />
      </div>
    </div>
  );
}
