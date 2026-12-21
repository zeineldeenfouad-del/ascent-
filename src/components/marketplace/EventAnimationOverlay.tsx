import { useMemo } from 'react';

interface EventAnimationOverlayProps {
  eventId: string;
  accentHex: string;
  secondaryHex: string;
  variant?: 'banner' | 'ambient';
}

type AnimationStyle =
  | 'snow_lights'
  | 'fireworks'
  | 'hearts'
  | 'lanterns_stars'
  | 'eid_confetti'
  | 'eid_diamonds'
  | 'spring_petals'
  | 'kurdish_wave'
  | 'tricolor_confetti'
  | 'iraqi_ribbons'
  | 'halloween_leaves'
  | 'speed_streaks'
  | 'cyber_matrix'
  | 'singles_confetti'
  | 'rose_petals'
  | 'gold_lines'
  | 'violet_bokeh'
  | 'balloons'
  | 'easter_pastel'
  | 'school_geo'
  | 'summer_sun'
  | 'winter_frost'
  | 'custom_sparkle';

const EVENT_ANIMATION_MAP: Record<string, AnimationStyle> = {
  christmas: 'snow_lights',
  new_year: 'fireworks',
  valentines_day: 'hearts',
  ramadan: 'lanterns_stars',
  eid_al_fitr: 'eid_confetti',
  eid_al_adha: 'eid_diamonds',
  nowruz: 'spring_petals',
  kurdish_flag_day: 'kurdish_wave',
  kurdish_celebrations: 'tricolor_confetti',
  iraqi_national_day: 'iraqi_ribbons',
  halloween: 'halloween_leaves',
  black_friday: 'speed_streaks',
  cyber_monday: 'cyber_matrix',
  singles_day: 'singles_confetti',
  mothers_day: 'rose_petals',
  fathers_day: 'gold_lines',
  womens_day: 'violet_bokeh',
  childrens_day: 'balloons',
  easter: 'easter_pastel',
  back_to_school: 'school_geo',
  summer_sale: 'summer_sun',
  winter_sale: 'winter_frost',
};

interface ParticleSpec {
  id: number;
  left: number;
  top: number;
  size: number;
  delay: number;
  duration: number;
  opacity: number;
  glyph?: string;
  color?: string;
  drift: number;
}

function makeSeededParticles(
  count: number,
  seed: number,
  colors: string[],
  glyphs?: string[],
): ParticleSpec[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const out: ParticleSpec[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      id: i,
      left: Math.round(rand() * 98 * 10) / 10,
      top: Math.round(rand() * 92 * 10) / 10,
      size: 6 + Math.round(rand() * 14),
      delay: Math.round(rand() * 6 * 10) / 10,
      duration: 4 + Math.round(rand() * 5 * 10) / 10,
      opacity: 0.45 + Math.round(rand() * 0.45 * 100) / 100,
      glyph: glyphs ? glyphs[i % glyphs.length] : undefined,
      color: colors[i % colors.length],
      drift: Math.round((rand() - 0.5) * 44),
    });
  }
  return out;
}

export function getEventAnimationLabel(eventId: string): string {
  switch (EVENT_ANIMATION_MAP[eventId] ?? 'custom_sparkle') {
    case 'snow_lights': return 'Falling Snow & String Lights';
    case 'fireworks': return 'Fireworks & Gold Glitter';
    case 'hearts': return 'Floating Hearts';
    case 'lanterns_stars': return 'Glowing Lanterns & Stars';
    case 'eid_confetti': return 'Golden Festive Burst';
    case 'eid_diamonds': return 'Emerald & Gold Shimmer';
    case 'spring_petals': return 'Spring Blossoms';
    case 'kurdish_wave': return 'Sun Rays & Tricolor Wave';
    case 'tricolor_confetti': return 'Festive Tricolor Petals';
    case 'iraqi_ribbons': return 'Celebratory Gold Ribbons';
    case 'halloween_leaves': return 'Autumn Leaves & Wisps';
    case 'speed_streaks': return 'Electric Speed Streaks';
    case 'cyber_matrix': return 'Cyber Pulse & Scanline';
    case 'singles_confetti': return 'Neon Confetti Stream';
    case 'rose_petals': return 'Drifting Rose Petals';
    case 'gold_lines': return 'Navy & Gold Streaks';
    case 'violet_bokeh': return 'Luminous Violet Bokeh';
    case 'balloons': return 'Floating Pastel Balloons';
    case 'easter_pastel': return 'Pastel Spring Float';
    case 'school_geo': return 'Floating Geometric Shapes';
    case 'summer_sun': return 'Golden Sunbeams & Bubbles';
    case 'winter_frost': return 'Icy Snow Crystals';
    default: return 'Ambient Celebration Sparkles';
  }
}

export function EventAnimationOverlay({
  eventId,
  accentHex,
  secondaryHex,
  variant = 'banner',
}: EventAnimationOverlayProps) {
  const style = EVENT_ANIMATION_MAP[eventId] ?? 'custom_sparkle';
  const count = variant === 'ambient' ? 14 : 22;

  const { particles, topLights } = useMemo(() => {
    const seedBase = eventId.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 1337);
    let colors = [accentHex, secondaryHex, '#FFFFFF'];
    let glyphs: string[] | undefined;

    switch (style) {
      case 'snow_lights':
        colors = ['#FFFFFF', '#E0F2FE', '#DBEAFE'];
        glyphs = ['❄', '✦', '•'];
        break;
      case 'fireworks':
        colors = ['#FBBF24', '#38BDF8', '#A855F7', '#FFFFFF'];
        glyphs = ['✦', '✺', '•', '✧'];
        break;
      case 'hearts':
        colors = ['#FB7185', '#F43F5E', '#FDA4AF', '#EC4899'];
        glyphs = ['♥', '♡'];
        break;
      case 'lanterns_stars':
        colors = ['#FDE68A', '#F59E0B', '#FEF3C7', '#C084FC'];
        glyphs = ['★', '✦', '☾'];
        break;
      case 'eid_confetti':
        colors = ['#FBBF24', '#FDE68A', '#10B981', '#FFFFFF'];
        glyphs = ['☾', '✦', '✧', '•'];
        break;
      case 'eid_diamonds':
        colors = ['#34D399', '#FBBF24', '#A7F3D0', '#FEF08A'];
        glyphs = ['◆', '✦', '✧'];
        break;
      case 'spring_petals':
        colors = ['#86EFAC', '#FDE047', '#F9A8D4', '#34D399'];
        glyphs = ['❀', '✿', '•'];
        break;
      case 'kurdish_wave':
        colors = ['#EF4444', '#FFFFFF', '#22C55E', '#FACC15'];
        glyphs = ['☀', '✦', '•'];
        break;
      case 'tricolor_confetti':
        colors = ['#EF4444', '#FFFFFF', '#22C55E', '#FBBF24'];
        glyphs = ['✦', '●', '✿'];
        break;
      case 'iraqi_ribbons':
        colors = ['#DC2626', '#FFFFFF', '#FBBF24', '#22C55E'];
        glyphs = ['★', '◆', '•'];
        break;
      case 'halloween_leaves':
        colors = ['#F97316', '#A855F7', '#FBBF24', '#FB923C'];
        glyphs = ['✦', '🍂', '•'];
        break;
      case 'speed_streaks':
        colors = ['#38BDF8', '#2563EB', '#A855F7', '#FFFFFF'];
        break;
      case 'cyber_matrix':
        colors = ['#22D3EE', '#3B82F6', '#818CF8', '#67E8F9'];
        break;
      case 'singles_confetti':
        colors = ['#EC4899', '#3B82F6', '#A855F7', '#38BDF8'];
        break;
      case 'rose_petals':
        colors = ['#F9A8D4', '#EC4899', '#E9D5FF', '#FBCFE8'];
        glyphs = ['❀', '✿', '♥'];
        break;
      case 'gold_lines':
        colors = ['#F59E0B', '#FDE68A', '#60A5FA'];
        break;
      case 'violet_bokeh':
        colors = ['#C084FC', '#A855F7', '#F472B6', '#E9D5FF'];
        break;
      case 'balloons':
        colors = ['#38BDF8', '#F472B6', '#FACC15', '#4ADE80', '#A855F7'];
        glyphs = ['●'];
        break;
      case 'easter_pastel':
        colors = ['#F9A8D4', '#A7F3D0', '#FDE68A', '#C4B5FD'];
        glyphs = ['•', '✦', '✿'];
        break;
      case 'school_geo':
        colors = ['#60A5FA', '#FBBF24', '#34D399', '#A78BFA'];
        glyphs = ['▲', '●', '◆', '★'];
        break;
      case 'summer_sun':
        colors = ['#FDE047', '#38BDF8', '#FDBA74', '#FFFFFF'];
        glyphs = ['○', '✦', '•'];
        break;
      case 'winter_frost':
        colors = ['#E0F2FE', '#BAE6FD', '#FFFFFF', '#93C5FD'];
        glyphs = ['❄', '❅', '✧'];
        break;
      default:
        glyphs = ['✦', '✧', '•'];
        break;
    }

    const p = makeSeededParticles(count, seedBase, colors, glyphs);
    const lights = style === 'snow_lights'
      ? ['#EF4444', '#22C55E', '#FBBF24', '#38BDF8', '#EF4444', '#22C55E', '#FBBF24', '#38BDF8', '#EF4444', '#22C55E', '#FBBF24', '#38BDF8']
      : [];
    return { particles: p, topLights: lights };
  }, [eventId, style, accentHex, secondaryHex, count]);

  const isAmbient = variant === 'ambient';
  const containerOpacity = isAmbient ? 'opacity-55' : 'opacity-95';

  return (
    <div
      className={`pointer-events-none overflow-hidden ${containerOpacity} ${
        isAmbient ? 'fixed inset-0 z-[25]' : 'absolute inset-0 z-[1]'
      }`}
      aria-hidden="true"
    >
      <style>{`
        @keyframes asc-ev-fall {
          0% { transform: translate3d(0, -24px, 0) rotate(0deg); opacity: 0; }
          12% { opacity: 1; }
          88% { opacity: 0.9; }
          100% { transform: translate3d(var(--ev-drift, 16px), 108vh, 0) rotate(220deg); opacity: 0; }
        }
        @keyframes asc-ev-fall-banner {
          0% { transform: translate3d(0, -20px, 0) rotate(0deg); opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 0.9; }
          100% { transform: translate3d(var(--ev-drift, 14px), 260px, 0) rotate(180deg); opacity: 0; }
        }
        @keyframes asc-ev-rise-banner {
          0% { transform: translate3d(0, 24px, 0) scale(0.7); opacity: 0; }
          20% { opacity: 0.95; }
          85% { opacity: 0.75; }
          100% { transform: translate3d(var(--ev-drift, 10px), -230px, 0) scale(1.15); opacity: 0; }
        }
        @keyframes asc-ev-rise-ambient {
          0% { transform: translate3d(0, 100vh, 0) scale(0.8); opacity: 0; }
          18% { opacity: 0.75; }
          85% { opacity: 0.6; }
          100% { transform: translate3d(var(--ev-drift, 12px), -10vh, 0) scale(1.1); opacity: 0; }
        }
        @keyframes asc-ev-twinkle {
          0%, 100% { opacity: 0.25; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1.25); }
        }
        @keyframes asc-ev-burst {
          0% { transform: scale(0.2); opacity: 0; }
          35% { opacity: 1; }
          100% { transform: scale(1.65); opacity: 0; }
        }
        @keyframes asc-ev-streak {
          0% { transform: translate3d(-120%, 0, 0) rotate(-22deg); opacity: 0; }
          25% { opacity: 0.8; }
          75% { opacity: 0.5; }
          100% { transform: translate3d(260%, 0, 0) rotate(-22deg); opacity: 0; }
        }
        @keyframes asc-ev-sway {
          0%, 100% { transform: rotate(-6deg); }
          50% { transform: rotate(6deg); }
        }
        @keyframes asc-ev-scan {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(420%); }
        }
        @keyframes asc-ev-wave {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .asc-ev-anim { animation: none !important; opacity: 0.25 !important; }
        }
      `}</style>

      {/* Christmas twinkling string lights */}
      {topLights.length > 0 && (
        <div className="flex w-full justify-between px-3 pt-1.5">
          {topLights.map((c, idx) => (
            <span
              key={idx}
              className="asc-ev-anim h-2 w-2 rounded-full"
              style={{
                backgroundColor: c,
                boxShadow: `0 0 10px ${c}`,
                animation: `asc-ev-twinkle ${1.4 + (idx % 3) * 0.4}s ease-in-out ${idx * 0.18}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* Kurdish Flag Day / Celebrations glowing tricolor ribbon */}
      {(style === 'kurdish_wave' || style === 'tricolor_confetti') && (
        <div
          className="asc-ev-anim absolute top-0 left-0 right-0 h-1.5"
          style={{
            background: 'linear-gradient(90deg, #EF4444, #FFFFFF, #22C55E, #FACC15, #EF4444)',
            backgroundSize: '200% 100%',
            animation: 'asc-ev-wave 5s linear infinite',
          }}
        />
      )}

      {/* Iraqi National Day ribbon */}
      {style === 'iraqi_ribbons' && (
        <div
          className="asc-ev-anim absolute top-0 left-0 right-0 h-1.5"
          style={{
            background: 'linear-gradient(90deg, #DC2626, #FFFFFF, #0F172A, #FBBF24, #DC2626)',
            backgroundSize: '200% 100%',
            animation: 'asc-ev-wave 5.5s linear infinite',
          }}
        />
      )}

      {/* Ramadan glowing swaying lanterns */}
      {style === 'lanterns_stars' && !isAmbient && (
        <div className="absolute top-0 right-6 hidden sm:flex gap-5">
          {[0, 0.7, 1.3].map((delay, idx) => (
            <div
              key={idx}
              className="asc-ev-anim flex flex-col items-center origin-top"
              style={{ animation: `asc-ev-sway ${3.2 + idx * 0.4}s ease-in-out ${delay}s infinite` }}
            >
              <span className="h-5 w-px bg-amber-300/70" />
              <span
                className="flex h-6 w-4 items-center justify-center rounded-md border border-amber-200/80 bg-amber-400/35 text-[9px] text-amber-100"
                style={{ boxShadow: '0 0 14px rgba(251, 191, 36, 0.75)' }}
              >
                ✦
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Cyber Monday scanline pulse */}
      {style === 'cyber_matrix' && (
        <div
          className="asc-ev-anim absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-cyan-400/20 to-transparent"
          style={{ animation: 'asc-ev-scan 3.6s linear infinite' }}
        />
      )}

      {/* Summer Sale radiant sun glow */}
      {style === 'summer_sun' && !isAmbient && (
        <div
          className="asc-ev-anim absolute -top-12 -right-12 h-44 w-44 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(253,224,71,0.5) 0%, rgba(251,146,60,0.2) 45%, transparent 72%)',
            animation: 'asc-ev-twinkle 4s ease-in-out infinite',
          }}
        />
      )}

      {/* Speed streaks (Black Friday / Cyber / Fathers Day) */}
      {(style === 'speed_streaks' || style === 'cyber_matrix' || style === 'gold_lines') &&
        particles.slice(0, isAmbient ? 5 : 9).map((p) => (
          <span
            key={p.id}
            className="asc-ev-anim absolute block rounded-full"
            style={{
              top: `${p.top}%`,
              left: 0,
              width: `${isAmbient ? 110 : 160}px`,
              height: style === 'gold_lines' ? '1.5px' : '2.5px',
              background: `linear-gradient(90deg, transparent, ${p.color}, transparent)`,
              boxShadow: `0 0 8px ${p.color}`,
              animation: `asc-ev-streak ${2.8 + (p.duration % 2.4)}s linear ${p.delay}s infinite`,
            }}
          />
        ))}

      {/* Fireworks / Eid bursts */}
      {(style === 'fireworks' || style === 'eid_confetti') &&
        particles.slice(0, isAmbient ? 5 : 7).map((p) => (
          <span
            key={`burst-${p.id}`}
            className="asc-ev-anim absolute rounded-full border-2 border-dashed"
            style={{
              left: `${p.left}%`,
              top: `${Math.min(72, p.top)}%`,
              width: `${28 + p.size * 1.4}px`,
              height: `${28 + p.size * 1.4}px`,
              borderColor: p.color,
              boxShadow: `0 0 12px ${p.color}`,
              animation: `asc-ev-burst ${2.2 + (p.id % 3) * 0.7}s ease-out ${p.delay}s infinite`,
            }}
          />
        ))}

      {/* Floating bokeh rings for Women's Day / Violet */}
      {style === 'violet_bokeh' &&
        particles.map((p) => (
          <span
            key={p.id}
            className="asc-ev-anim absolute rounded-full border"
            style={{
              left: `${p.left}%`,
              bottom: '-16px',
              width: `${p.size + 10}px`,
              height: `${p.size + 10}px`,
              borderColor: p.color,
              backgroundColor: `${p.color}22`,
              ['--ev-drift' as string]: `${p.drift}px`,
              animation: `${isAmbient ? 'asc-ev-rise-ambient' : 'asc-ev-rise-banner'} ${p.duration + 1.5}s ease-in-out ${p.delay}s infinite`,
            }}
          />
        ))}

      {/* Rising elements (Hearts, Balloons, Summer bubbles, Stars) */}
      {(style === 'hearts' ||
        style === 'balloons' ||
        style === 'summer_sun' ||
        style === 'custom_sparkle') &&
        particles.map((p) => (
          <span
            key={p.id}
            className="asc-ev-anim absolute font-bold leading-none select-none"
            style={{
              left: `${p.left}%`,
              bottom: '-18px',
              fontSize: `${style === 'balloons' ? p.size + 8 : p.size}px`,
              color: p.color,
              textShadow: `0 0 8px ${p.color}99`,
              ['--ev-drift' as string]: `${p.drift}px`,
              animation: `${isAmbient ? 'asc-ev-rise-ambient' : 'asc-ev-rise-banner'} ${p.duration + 1}s ease-in-out ${p.delay}s infinite`,
            }}
          >
            {p.glyph || '✦'}
          </span>
        ))}

      {/* Falling elements (Snow, Frost, Petals, Leaves, Confetti, Geometric) */}
      {(style === 'snow_lights' ||
        style === 'winter_frost' ||
        style === 'spring_petals' ||
        style === 'rose_petals' ||
        style === 'halloween_leaves' ||
        style === 'tricolor_confetti' ||
        style === 'iraqi_ribbons' ||
        style === 'kurdish_wave' ||
        style === 'singles_confetti' ||
        style === 'easter_pastel' ||
        style === 'school_geo' ||
        style === 'eid_diamonds' ||
        style === 'fireworks' ||
        style === 'eid_confetti') &&
        particles.map((p) => (
          <span
            key={`f-${p.id}`}
            className="asc-ev-anim absolute leading-none select-none"
            style={{
              left: `${p.left}%`,
              top: '-22px',
              fontSize: p.glyph ? `${p.size}px` : undefined,
              width: p.glyph ? undefined : `${Math.max(4, Math.round(p.size * 0.5))}px`,
              height: p.glyph ? undefined : `${Math.max(8, Math.round(p.size * 0.9))}px`,
              borderRadius: p.glyph ? undefined : '2px',
              backgroundColor: p.glyph ? undefined : p.color,
              color: p.color,
              textShadow: p.glyph ? `0 0 6px ${p.color}88` : undefined,
              ['--ev-drift' as string]: `${p.drift}px`,
              animation: `${isAmbient ? 'asc-ev-fall' : 'asc-ev-fall-banner'} ${p.duration}s linear ${p.delay}s infinite`,
            }}
          >
            {p.glyph || ''}
          </span>
        ))}

      {/* Twinkling stars for Ramadan */}
      {style === 'lanterns_stars' &&
        particles.map((p) => (
          <span
            key={`st-${p.id}`}
            className="asc-ev-anim absolute leading-none select-none"
            style={{
              left: `${p.left}%`,
              top: `${p.top}%`,
              fontSize: `${Math.max(9, p.size - 2)}px`,
              color: p.color,
              textShadow: `0 0 10px ${p.color}`,
              animation: `asc-ev-twinkle ${1.8 + (p.id % 4) * 0.5}s ease-in-out ${p.delay}s infinite`,
            }}
          >
            {p.glyph}
          </span>
        ))}
    </div>
  );
}
