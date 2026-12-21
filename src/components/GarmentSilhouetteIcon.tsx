import type { GarmentType } from '../types/studio';

interface GarmentSilhouetteIconProps {
  garment: GarmentType;
  className?: string;
}

export function GarmentSilhouetteIcon({
  garment,
  className = 'w-14 h-14',
}: GarmentSilhouetteIconProps) {
  switch (garment) {
    case 'tshirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 18L15 29L21 26V54H43V26L49 29L54 18L42 10C40 14 36 16 32 16C28 16 24 14 22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M25 11.5C27 14 29.5 15 32 15C34.5 15 37 14 39 11.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'tank_top':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10H26.5C27.5 16.5 29.5 19.5 32 19.5C34.5 19.5 36.5 16.5 37.5 10H42C42 20 45 25 47 27V54H17V27C19 25 22 20 22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M25.5 11.5C26.8 18 29.2 21.5 32 21.5C34.8 21.5 37.2 18 38.5 11.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'football_jersey':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 18L15 29L21 26V54H43V26L49 29L54 18L42 10L32 18L22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 10L11 17.5M42 10L53 17.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M25 12L32 18L39 12" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'basketball_jersey':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 10H26C27.5 14.5 29.5 17 32 17C34.5 17 36.5 14.5 38 10H43C43 20 46 25 48 27V54H16V27C18 25 21 20 21 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M25 11.5L32 19L39 11.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M18 30V54M46 30V54" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'longsleeve':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L11 16L6 45L13 46L18 26V54H46V26L51 46L58 45L53 16L42 10C40 14 36 16 32 16C28 16 24 14 22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M7.5 41H14M50 41H56.5" stroke="currentColor" strokeWidth="1.7" />
          <path d="M24 11C26.5 14 29 15 32 15C35 15 37.5 14 40 11" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'shirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 9L11 15L6 45L13 46.5L18 27V53.5C22.5 55.5 27.5 56 32 56C36.5 56 41.5 55.5 46 53.5V27L51 46.5L58 45L53 15L41 9L32 16.5L23 9Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M23 9L25.5 19.5L32 16.5L38.5 19.5L41 9" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M24 10.5C26.5 13 29.2 14 32 14C34.8 14 37.5 13 40 10.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M32 16.5V55.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M7.5 41.5L14 42.5M50 42.5L56.5 41.5" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="32" cy="23.5" r="1.15" fill="currentColor" />
          <circle cx="32" cy="30.5" r="1.15" fill="currentColor" />
          <circle cx="32" cy="37.5" r="1.15" fill="currentColor" />
          <circle cx="32" cy="44.5" r="1.15" fill="currentColor" />
        </svg>
      );
    case 'hoodie':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 15C21 9 25.5 6 32 6C38.5 6 43 9 43 15L54 20L56 43L48 44L45 27V54H19V27L16 44L8 43L10 20L21 15Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 15C24.5 19 28 21 32 21C36 21 39.5 19 42 15" stroke="currentColor" strokeWidth="1.8" />
          <path d="M28 20V29M36 20V29" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M22 48L24 38H40L42 48H22Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'jacket':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 17L7 45L15 46L19 27V54H45V27L49 46L57 45L54 17L42 10L37 15H27L22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 15V54" stroke="currentColor" strokeWidth="1.8" />
          <path d="M21 11.5L11 18L8.5 42M43 11.5L53 18L55.5 42" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M19 50H45" stroke="currentColor" strokeWidth="1.8" />
          <path d="M24 34L27 42M40 34L37 42" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'pant':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 10H45L48 54H36L32 29L28 54H16L19 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18.5 16H45.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 16V24" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'shorts':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M17 14H47L51 44H36L32 31L28 44H13L17 14Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M16.5 20H47.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 20V28" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'puffer_jacket':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 9H43L55 18L57 44L49 46L45 27V54H19V27L15 46L7 44L9 18L21 9Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 9V54M19 25H45M19 35H45M19 45H45" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'sweater':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 11L10 17L6 45L14 46L19 27V53H45V27L50 46L58 45L54 17L42 11C39.5 15 36 16.5 32 16.5C28 16.5 24.5 15 22 11Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M19 49H45M7 42H14M50 42H57" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'fleece':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 9H41L43 14L54 19L56 44L48 45L45 27V53H19V27L16 45L8 44L10 19L21 14L23 9Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 9V28M21 14H43" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'cardigan':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 17L6 45L14 46L19 27V53H45V27L50 46L58 45L54 17L42 10L32 27L22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 27V53M19 49H45M7 42H14M50 42H57" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="32" cy="31" r="1.2" fill="currentColor" />
          <circle cx="32" cy="37" r="1.2" fill="currentColor" />
          <circle cx="32" cy="43" r="1.2" fill="currentColor" />
          <circle cx="32" cy="49" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'overcoat':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 9L10 16L7 42L14 43L18 26L15 57H49L46 26L50 43L57 42L54 16L42 9L32 18L22 9Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 18V57M23 11L27 25L32 22L37 25L41 11" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="28" cy="34" r="1.2" fill="currentColor" />
          <circle cx="36" cy="34" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'polo':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 18L15 29L21 26V54H43V26L49 29L54 18L42 10L32 16L22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 10L26 19L32 16L38 19L42 10" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M32 16V27" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="32" cy="20" r="1.1" fill="currentColor" />
          <circle cx="32" cy="24.5" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'sweatshirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 11L10 17L6 45L14 46L19 27V53H45V27L50 46L58 45L54 17L42 11C39.5 15 36 16.5 32 16.5C28 16.5 24.5 15 22 11Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M28 16L32 21L36 16" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M19 49H45M7 42H14M50 42H57" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'zip_hoodie':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 15C21 9 25.5 6 32 6C38.5 6 43 9 43 15L54 20L56 43L48 44L45 27V54H19V27L16 44L8 43L10 20L21 15Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 15C24.5 19 28 21 32 21C36 21 39.5 19 42 15" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 21V54" stroke="currentColor" strokeWidth="1.8" />
          <path d="M22 48L24 39H30V48H22ZM34 39H40L42 48H34V39Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'varsity_jacket':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 10L11 17L7 45L15 46L19 27V53H45V27L49 46L57 45L53 17L41 10C39 14 35.5 16 32 16C28.5 16 25 14 23 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 16V53" stroke="currentColor" strokeWidth="1.6" />
          <path d="M19 49H45M8 42H15M49 42H56" stroke="currentColor" strokeWidth="1.8" />
          <path d="M24 35L27 42M40 35L37 42" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="32" cy="23" r="1.2" fill="currentColor" />
          <circle cx="32" cy="31" r="1.2" fill="currentColor" />
          <circle cx="32" cy="39" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'jeans':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 10H45L48 54H36L32 29L28 54H16L19 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18.5 16H45.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M32 16V24" stroke="currentColor" strokeWidth="1.6" />
          <path d="M19 21C22 21 24.5 19 25 16M45 21C42 21 39.5 19 39 16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M24 10V16M40 10V16" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'cargo_pants':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 10H46L49 54H36L32 29L28 54H15L18 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M17.5 16H46.5" stroke="currentColor" strokeWidth="1.8" />
          <rect x="14.5" y="27" width="8" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="41.5" y="27" width="8" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M14.5 31H22.5M41.5 31H49.5" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'joggers':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 10H45L47 49H36L32 28L28 49H17L19 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M19 15H45M29 15V22M35 15V22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="17" y="49" width="11" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
          <rect x="36" y="49" width="11" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'sweatpants':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 10H46L50 54H36L32 29L28 54H14L18 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 16H46M29 16L27 23M35 16L37 23" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'dress':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 10L12 16L16 25L22 23L24 31L13 55H51L40 31L42 23L48 25L52 16L41 10C39 14 35.5 16 32 16C28.5 16 25 14 23 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M24 31H40" stroke="currentColor" strokeWidth="1.6" />
          <path d="M27 31L22 55M32 31V55M37 31L42 55" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case 'skirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M21 15H43L52 51H12L21 15Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M20 21H44" stroke="currentColor" strokeWidth="1.7" />
          <path d="M26 21L21 51M32 21V51M38 21L43 51" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'oversized_tshirt':
    case 'slim_tshirt':
    case 'training_shirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d={
              garment === 'oversized_tshirt'
                ? 'M20 10L6 19L12 33L19 29V55H45V29L52 33L58 19L44 10C41 14 36.5 16 32 16C27.5 16 23 14 20 10Z'
                : 'M23 10L12 17L16 27L22 24V54H42V24L48 27L52 17L41 10C39 14 35.5 16 32 16C28.5 16 25 14 23 10Z'
            }
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {garment === 'training_shirt' && (
            <path d="M22 11L13 18M42 11L51 18" stroke="currentColor" strokeWidth="1.8" />
          )}
        </svg>
      );
    case 'crop_top':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 14L10 21L15 31L21 28V42H43V28L49 31L54 21L42 14C40 18 36 20 32 20C28 20 24 18 22 14Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M21 38H43" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 2" />
        </svg>
      );
    case 'oversized_hoodie':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M20 15C20 8.5 25 5.5 32 5.5C39 5.5 44 8.5 44 15L57 21L59 45L50 46L47 28V55H17V28L14 46L5 45L7 21L20 15Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 15C24.5 19.5 28 21.5 32 21.5C36 21.5 39.5 19.5 42 15M22 48L24 38H40L42 48H22Z" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'compression_shirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 10L12 16L8 46L14 47L19 26V54H45V26L50 47L56 46L52 16L41 10C39 14 35.5 16 32 16C28.5 16 25 14 23 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M24 22L23 50M40 22L41 50" stroke="currentColor" strokeWidth="1.3" strokeDasharray="3 2" />
        </svg>
      );
    case 'soccer_jersey':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M22 10L10 18L15 29L21 26V54H43V26L49 29L54 18L42 10L32 19L22 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M24 11L32 20L40 11" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'dress_shirt':
    case 'flannel_shirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 9L11 15L6 45L13 46.5L18 27V54H46V27L51 46.5L58 45L53 15L41 9L32 16.5L23 9Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M32 16.5V54M23 9L25.5 19L32 16.5L38.5 19L41 9" stroke="currentColor" strokeWidth="1.6" />
          {garment === 'flannel_shirt' && (
            <>
              <rect x="21" y="25" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.4" />
              <rect x="36" y="25" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.4" />
            </>
          )}
        </svg>
      );
    case 'denim_jacket':
    case 'leather_jacket':
    case 'bomber_jacket':
    case 'windbreaker':
    case 'blazer':
    case 'raincoat':
    case 'sports_tracksuit':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d={
              garment === 'raincoat'
                ? 'M22 9L10 16L6 43L14 44L18 26L15 57H49L46 26L50 44L58 43L54 16L42 9L32 16L22 9Z'
                : 'M22 10L10 17L7 45L15 46L19 27V53H45V27L49 46L57 45L54 17L42 10L32 16L22 10Z'
            }
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d={
              garment === 'leather_jacket'
                ? 'M35 16L29 53M23 11L27 27L34 19'
                : garment === 'blazer'
                  ? 'M32 24V53M23 10L28 28L32 24L36 28L41 10'
                  : 'M32 16V53'
            }
            stroke="currentColor"
            strokeWidth="1.6"
          />
          {garment === 'denim_jacket' && (
            <>
              <rect x="22" y="23" width="6.5" height="6.5" rx="0.8" stroke="currentColor" strokeWidth="1.3" />
              <rect x="35.5" y="23" width="6.5" height="6.5" rx="0.8" stroke="currentColor" strokeWidth="1.3" />
            </>
          )}
        </svg>
      );
    case 'vest':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M23 10H41L46 25V54H18V25L23 10Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 10V54M18 28H46M18 39H46" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'baggy_jeans':
    case 'skinny_jeans':
    case 'straight_jeans':
    case 'track_pants':
    case 'chinos':
    case 'leggings':
    case 'sports_leggings':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d={
              garment === 'baggy_jeans'
                ? 'M17 10H47L52 54H36L32 30L28 54H12L17 10Z'
                : garment === 'skinny_jeans' || garment === 'leggings' || garment === 'sports_leggings'
                  ? 'M20 10H44L42 54H35L32 28L29 54H22L20 10Z'
                  : 'M18 10H46L48 54H35L32 29L29 54H16L18 10Z'
            }
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 16H46M32 16V24" stroke="currentColor" strokeWidth="1.6" />
          {garment === 'track_pants' && (
            <path d="M21 16L19 52M43 16L45 52" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 2" />
          )}
        </svg>
      );
    case 'basketball_shorts':
    case 'sports_shorts':
    case 'athletic_shorts':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d={
              garment === 'basketball_shorts'
                ? 'M15 12H49L53 48H36L32 33L28 48H11L15 12Z'
                : 'M17 14H47L50 42H35L32 30L29 42H14L17 14Z'
            }
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M15 18H49" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'baseball_cap':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M14 38C14 23 22 15 34 15C45 15 51 23 51 38H14Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M14 38H55C57 38 58 43 52 44H14V38Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M32 15V38" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'bucket_hat':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M20 18H44L47 36H17L20 18Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M17 36L8 46C18 49 46 49 56 46L47 36" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 32H46" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'beanie':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M16 36C16 20 22 13 32 13C42 13 48 20 48 36" stroke="currentColor" strokeWidth="2.2" />
          <rect x="14" y="36" width="36" height="14" rx="4" stroke="currentColor" strokeWidth="2.2" />
          <path d="M22 36V50M32 36V50M42 36V50" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case 'socks':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M26 10H40V36L24 47C19 50 15 47 16 42L26 32V10Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M26 17H40M26 21H40" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'scarf':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="14" y="13" width="36" height="14" rx="6" stroke="currentColor" strokeWidth="2.2" />
          <path d="M20 27V50H30V27M36 27V46H46V27" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M22 50V54M26 50V54M29 50V54M38 46V50M42 46V50M45 46V50" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'gloves':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M22 34V18C22 16 25 16 25 18V28M25 28V12C25 10 29 10 29 12V27M29 27V11C29 9 33 9 33 11V27M33 27V15C33 13 37 13 37 15V31L43 27C45 26 47 29 45 31L39 40V52H21V34Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M21 44H39" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'backpack':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M25 14V10C25 7.5 39 7.5 39 10V14" stroke="currentColor" strokeWidth="2.2" />
          <rect x="16" y="14" width="32" height="40" rx="10" stroke="currentColor" strokeWidth="2.2" />
          <rect x="21" y="31" width="22" height="17" rx="4" stroke="currentColor" strokeWidth="1.8" />
          <path d="M21 36H43" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'gym_bag':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="24" width="48" height="24" rx="10" stroke="currentColor" strokeWidth="2.2" />
          <path d="M22 24C22 14 42 14 42 24" stroke="currentColor" strokeWidth="2.2" />
          <path d="M20 24V48M44 24V48M25 36H39" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'pajama_set':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M23 7L12 12L10 26H16V31H48V26H54L52 12L41 7L32 12L23 7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M19 35H45L47 57H35L32 42L29 57H17L19 35Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'sleep_shirt':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M22 9L10 17L15 28L20 25L18 55H46L44 25L49 28L54 17L42 9C40 13 36 15 32 15C28 15 24 13 22 9Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case 'bathrobe':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M22 8L10 16L6 40L14 41L18 25L14 56H50L46 25L50 41L58 40L54 16L42 8L32 22L22 8Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M17 34H47M32 22V56" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'underwear':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M12 19H52V30L37 47H27L12 30V19Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12 25H52" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'boxers':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M13 17H51L53 45H36L32 35L28 45H11L13 17Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12.5 23H51.5M32 23V35" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
  }
}
