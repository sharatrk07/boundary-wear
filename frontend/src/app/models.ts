export interface Product {
  id: string;
  name: string;
  category_code: string;
  team_code: string | null;
  price_paise: number;
}
export interface ProductPage { items: Product[]; total: number; }
export interface ProductDetail extends Product {
  description: string;
  variants: { id: string; size: string; colour: string; stock: number }[];
}
export interface Option { code: string; name: string; }
