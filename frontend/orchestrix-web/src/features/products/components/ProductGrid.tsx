import { getProducts, ProductQueryParams } from "../api/getProducts";
import { ProductCard } from "./ProductCard";

interface ProductGridProps {
  params?: ProductQueryParams;
}

export async function ProductGrid({ params }: ProductGridProps = {}) {
  const products = await getProducts(params);

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border rounded-xl bg-bg-surface">
        <p className="text-muted-foreground text-lg">
          No products found. The catalog is currently empty.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
