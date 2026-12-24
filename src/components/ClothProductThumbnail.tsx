import { useEffect, useState } from 'react';
import {
  getGarmentRenderUrl,
  getTintedGarmentRenderUrl,
  hasGarmentRender,
  resolveThumbnailToneHex,
  subscribeGarmentRenderReady,
} from '../data/garmentRenderAssets';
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
  const hasModelRender = hasGarmentRender(garment);

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    if (hasModelRender) {
      unsubs.push(subscribeGarmentRenderReady(garment, side, () => setReadyTick((n) => n + 1)));
      return () => {
        unsubs.forEach((fn) => fn());
      };
    }
    if (hasFrontBackPhotoMockup(garment)) {
      unsubs.push(subscribeFrontBackMockupsReady(() => setReadyTick((n) => n + 1)));
    }
    if (hasPhotoClothMockup(garment)) {
      unsubs.push(subscribePhotoMockupsReady(() => setReadyTick((n) => n + 1)));
    }
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [garment, side, hasModelRender]);

  // If explicitly used as a small icon inside a compact button, preserve icon sizing
  if (iconClassName) {
    return <GarmentSilhouetteIcon garment={garment} className={iconClassName} />;
  }

  // Priority 1: Uniform studio-lit WebP front/back renders generated from public/models/*.glb
  if (hasModelRender) {
    const effectiveHex = resolveThumbnailToneHex(garment, color, toneHex);
    const tintedUrl = getTintedGarmentRenderUrl(garment, side, effectiveHex, 360);
    const src = tintedUrl ?? getGarmentRenderUrl(garment, side);
    return (
      <img
        src={src}
        alt={alt ?? `${color} ${garment} ${side} view`}
        loading="lazy"
        decoding="async"
        className={`bg-[#F4F6F9] object-contain ${className}`}
      />
    );
  }

  // Priority 2: Dedicated studio front/back photos for garments without a 3D model
  if (hasFrontBackPhotoMockup(garment)) {
    const effectiveHex = toneHex;
    const url = getFrontBackPhotoSliceUrl(garment, side, effectiveHex, 300);
    if (url) {
      return (
        <img
          src={url}
          alt={alt ?? `${color} ${garment} ${side} view`}
          loading="lazy"
          className={`bg-[#F4F6F9] ${className}`}
        />
      );
    }
  }

  // Priority 3: Legacy photo grid fallback (front view)
  if (side === 'front' && !preferStudioWhite && hasPhotoClothMockup(garment)) {
    const sliceUrl = getClothMockupSliceUrl(garment, color, side, 240);
    if (sliceUrl) {
      return (
        <img
          src={sliceUrl}
          alt={alt ?? `${color} ${garment}`}
          loading="lazy"
          className={`bg-[#F4F6F9] ${className}`}
        />
      );
    }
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
          : 'bg-[#F4F6F9]'
      }`}
    >
      <div
        className="relative flex h-[60%] w-[60%] items-center justify-center rounded-2xl transition-transform duration-300"
        style={{
          color: swatchIsVeryLight ? '#475569' : effectiveHex,
        }}
      >
        <GarmentSilhouetteIcon
          garment={garment}
          className="h-full w-full drop-shadow-[0_10px_20px_rgba(15,23,42,0.16)]"
        />
      </div>
    </div>
  );
}
