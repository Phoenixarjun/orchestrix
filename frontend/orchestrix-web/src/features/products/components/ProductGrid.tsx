import { getProducts, ProductQueryParams } from "../api/getProducts";
import { ProductGridWithStock } from "./ProductGridWithStock";

interface ProductGridProps {
  params?: ProductQueryParams;
}

export async function ProductGrid({ params }: ProductGridProps = {}) {
  const products = await getProducts(params);

  return <ProductGridWithStock products={products} />;
}
