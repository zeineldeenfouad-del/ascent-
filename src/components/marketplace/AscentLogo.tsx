export function AscentLogo({
  compact = false,
  lightText = true,
  slogan,
  wordmarkClass = '',
}: {
  compact?: boolean;
  lightText?: boolean;
  slogan?: string;
  /** Extra classes for the name beside the mark, e.g. to hide it on very narrow phones. */
  wordmarkClass?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] shadow-md shadow-[#2563EB]/25">
        <svg viewBox="0 0 32 32" className="h-5 w-5 text-white" fill="none" aria-hidden="true">
          <path
            d="M16 4L27 26H21.5L16 14.5L10.5 26H5L16 4Z"
            fill="currentColor"
          />
          <path
            d="M11.5 22.5H20.5"
            stroke="#93C5FD"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className={`leading-none ${wordmarkClass}`}>
        <div
          className={`text-[15px] font-extrabold tracking-[0.09em] whitespace-nowrap ${
            lightText ? 'text-white' : 'text-[#0F172A] dark:text-white'
          }`}
        >
          ASCENT <span className="text-[#60A5FA]">SHOP</span>
        </div>
        {!compact && (
          <div
            className={`mt-1 text-[9.5px] font-semibold tracking-[0.18em] whitespace-nowrap ${
              lightText ? 'text-[#CBD5E1]' : 'text-[#64748B] dark:text-[#A7B0D6]'
            }`}
          >
            {slogan || 'WEAR YOUR STYLE.'}
          </div>
        )}
      </div>
    </div>
  );
}
