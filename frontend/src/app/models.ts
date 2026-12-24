export interface Product {
  id: string;
  name: string;
  category_code: string;
  team_code: string | null;
  price_paise: number;
  image_url: string;
}
export interface ProductPage { items: Product[]; total: number; }
export interface ProductDetail extends Product {
  description: string;
  variants: { id: string; size: string; colour: string; stock: number }[];
  images: { url: string }[];
}
export interface Option { code: string; name: string; }

export const TEAM_LIST = [
  { code: 'kitsune', name: 'Kitsune Strikers' },
  { code: 'ronin', name: 'Ronin Royals' },
  { code: 'shinobi', name: 'Shinobi Shadows' },
  { code: 'mecha', name: 'Mecha Mavericks' },
  { code: 'oni', name: 'Oni Outlaws' },
  { code: 'sakura', name: 'Sakura Sixers' },
];
export const CATEGORY_LIST = [
  { code: 'jersey', name: 'Jerseys', art: '/art/kitsune-jersey.svg' },
  { code: 'tee', name: 'Tees', art: '/art/oni-manga.svg' },
  { code: 'hoodie', name: 'Hoodies and Jackets', art: '/art/ronin-jacket.svg' },
  { code: 'shorts', name: 'Shorts', art: '/art/shinobi-shorts.svg' },
  { code: 'bat', name: 'Bats', art: '/art/mecha-bat.svg' },
  { code: 'accessory', name: 'Accessories', art: '/art/sakura-cap.svg' },
];
export const teamName = (code: string | null) => TEAM_LIST.find(t => t.code === code)?.name ?? '';
