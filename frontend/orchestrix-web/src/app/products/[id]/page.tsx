import { notFound } from "next/navigation";
import { getProductById } from "@/features/products/api/getProductById";
import { ProductDetailClient } from "@/features/products/components/ProductDetailClient";

export const dynamic = 'force-dynamic';

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}
