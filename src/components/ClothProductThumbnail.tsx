import { useEffect, useState } from 'react';
import {
  getFrontBackPhotoSliceUrl,
  hasFrontBackPhotoMockup,
  subscribeFrontBackMockupsReady,
} from '../data/frontBackMockupAssets';
import {
  getClothMockupSliceUrl,
  hasPhotoClothMockup,
  subscribePhotoMockupsReady,
} from '../data/photoClothAssets';
import type { GarmentColor, GarmentType } from '../types/studio';
import { GarmentSilhouetteIcon } from './GarmentSilhouetteIcon';

interface ClothProductThumbnailProps {
  garment: GarmentType;
  color?: GarmentColor;
  toneHex?: string;
  side?: 'front' | 'back';
  className?: string;
  iconClassName?: string;
  alt?: string;
  preferStudioWhite?: boolean;
}

export function ClothProductThumbnail({
  garment,
  color = 'black',
  toneHex,
  side = 'front',
  className = 'w-full h-full object-cover rounded-lg',
  iconClassName,
  alt,
  preferStudioWhite = false,
}: ClothProductThumbnailProps) {
  const [, setReadyTick] = useState(0);

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    if (hasFrontBackPhotoMockup(garment)) {
      unsubs.push(subscribeFrontBackMockupsReady(() => setReadyTick((n) => n + 1)));
    }
    if (hasPhotoClothMockup(garment)) {
      unsubs.push(subscribePhotoMockupsReady(() => setReadyTick((n) => n + 1)));
    }
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [garment]);

  // Priority 1: Blank separate Front + Back studio photos (zero branding)
  if (hasFrontBackPhotoMockup(garment)) {
    const effectiveHex = toneHex;
    const url = getFrontBackPhotoSliceUrl(garment, side, effectiveHex, 300);
    if (url) {
      return (
        <img
          src={url}
          alt={alt ?? `${color} ${garment} ${side} view`}
          className={`bg-white ${className}`}
        />
      );
    }
  }

  // Priority 2: Legacy photo grid fallback (front view)
  if (side === 'front' && !preferStudioWhite && hasPhotoClothMockup(garment)) {
    const sliceUrl = getClothMockupSliceUrl(garment, color, side, 240);
    if (sliceUrl) {
      return (
        <img
          src={sliceUrl}
          alt={alt ?? `${color} ${garment}`}
          className={`bg-[#050712] ${className}`}
        />
      );
    }
  }

  // If explicitly used as a small icon inside a compact button, preserve icon sizing
  if (iconClassName) {
    return <GarmentSilhouetteIcon garment={garment} className={iconClassName} />;
  }

  const effectiveHex = toneHex || (color === 'white' ? '#F3F2EC' : '#15161A');
  const isLightBackdrop = preferStudioWhite || color === 'white';
  const swatchIsVeryLight =
    effectiveHex.toLowerCase() === '#f3f2ec' || effectiveHex.toLowerCase() === '#ffffff';

  return (
    <div
      role="img"
      aria-label={alt ?? `${color} ${garment} ${side} view`}
      className={`relative flex items-center justify-center overflow-hidden ${className} ${
        isLightBackdrop
          ? 'bg-gradient-to-b from-white via-slate-50 to-slate-100'
          : 'bg-[radial-gradient(ellipse_at_50%_38%,#1E2A64_0%,#0B1130_58%,#050712_100%)]'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-x-8 bottom-3 h-4 rounded-full blur-md ${
          isLightBackdrop ? 'bg-slate-900/12' : 'bg-[#60A5FA]/20'
        }`}
      />
      <div
        className="relative flex h-[60%] w-[60%] items-center justify-center rounded-2xl transition-transform duration-300"
        style={{
          color:
            isLightBackdrop && swatchIsVeryLight
              ? '#475569'
              : isLightBackdrop
                ? effectiveHex
                : swatchIsVeryLight
                  ? '#E2E8F0'
                  : effectiveHex,
        }}
      >
        <GarmentSilhouetteIcon
          garment={garment}
          className="h-full w-full drop-shadow-[0_10px_20px_rgba(15,23,42,0.16)]"
        />
      </div>
      {side === 'back' && !preferStudioWhite && (
        <span
          className={`pointer-events-none absolute bottom-1.5 right-2 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
            isLightBackdrop
              ? 'bg-slate-900/10 text-slate-600'
              : 'bg-white/10 text-slate-200'
          }`}
        >
          Back
        </span>
      )}
    </div>
  );
}
