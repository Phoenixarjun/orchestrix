export interface Product {
  id: string; // Mapped from Mongo ID
  name: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  inStock: boolean;
  imageUrl?: string;
}
