import heroBanner from '../../assets/images/hero_marketplace_banner_1797609558990.jpg';
import promoStudio from '../../assets/images/promo_custom_studio_1797609560402.jpg';
import catFootwear from '../../assets/images/cat_footwear_athletic_1797609558734.jpg';
import catElectronics from '../../assets/images/cat_electronics_tech_1797609560836.jpg';
import catWatches from '../../assets/images/cat_watches_accessories_1797609560898.jpg';
import catHome from '../../assets/images/cat_home_living_1797609560722.jpg';
import catBeauty from '../../assets/images/cat_beauty_studio.webp';
import catAccessories from '../../assets/images/cat_accessories_studio.webp';
import catGaming from '../../assets/images/cat_gaming_studio.webp';
import catLifestyle from '../../assets/images/cat_lifestyle_studio.webp';

import kidsFleeceHoodie from '../../assets/images/kids_fleece_hoodie_1797610670886.jpg';
import kidsBasketballSet from '../../assets/images/kids_basketball_set_1797610669463.jpg';
import kidsFootballKit from '../../assets/images/kids_football_kit_1797610671470.jpg';
import kidsGraphicTee from '../../assets/images/kids_graphic_tee_1797610670615.jpg';
import kidsPufferJacket from '../../assets/images/kids_puffer_jacket_1797610670508.jpg';
import kidsRunningSneakers from '../../assets/images/kids_running_sneakers_1797610686279.jpg';
import kidsTechJoggers from '../../assets/images/kids_tech_joggers_1797610684875.jpg';
import kidsDenimOveralls from '../../assets/images/kids_denim_overalls_1797610685629.jpg';
import kidsSchoolBackpack from '../../assets/images/kids_school_backpack_1797610686869.jpg';
import kidsBeanieMittens from '../../assets/images/kids_beanie_mittens_1797610685813.jpg';
import type { MarketplaceProduct } from '../../types/marketplace';

export const MARKETPLACE_MEDIA = {
  hero: heroBanner,
  studio: promoStudio,
  footwear: catFootwear,
  electronics: catElectronics,
  watches: catWatches,
  home: catHome,
  beauty: catBeauty,
  accessories: catAccessories,
  gaming: catGaming,
  lifestyle: catLifestyle,
  kidsHoodie: kidsFleeceHoodie,
  kidsBackpack: kidsSchoolBackpack,
} as const;

export type MarketplaceMediaKey = keyof typeof MARKETPLACE_MEDIA;

export const KIDS_PRODUCT_IMAGE_MAP: Record<string, string> = {
  kids_fleece_hoodie: kidsFleeceHoodie,
  kids_basketball_set: kidsBasketballSet,
  kids_football_kit: kidsFootballKit,
  kids_graphic_tee: kidsGraphicTee,
  kids_puffer_jacket: kidsPufferJacket,
  kids_running_sneakers: kidsRunningSneakers,
  kids_tech_joggers: kidsTechJoggers,
  kids_denim_overalls: kidsDenimOveralls,
  kids_school_backpack: kidsSchoolBackpack,
  kids_beanie_mittens: kidsBeanieMittens,
};

export function attachMarketplaceMedia(products: MarketplaceProduct[]): MarketplaceProduct[] {
  return products.map((product) => {
    const mapped = KIDS_PRODUCT_IMAGE_MAP[product.id];
    if (!mapped) return product;
    if (product.images.length > 0 && product.images[0] === mapped) return product;
    return {
      ...product,
      images: [mapped, ...product.images.filter((url) => url !== mapped)],
    };
  });
}
