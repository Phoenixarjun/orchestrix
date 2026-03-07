import Image from "next/image";
import { notFound } from "next/navigation";
import { ShoppingCart, Zap, ShieldCheck, Truck } from "lucide-react";
import { getProductById } from "@/features/products/api/getProductById";
import { Button } from "@/components/ui/Button";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  const fallbackImage = `https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=800&fit=crop`;
  const displayImage = product.imageUrl || fallbackImage;

  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8 md:py-12">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-16">
          
          {/* Left: Product Image */}
          <div className="w-full md:w-1/2 flex justify-center">
            <div className="relative w-full aspect-square max-w-lg rounded-2xl overflow-hidden border border-border bg-muted shadow-sm group">
              <Image 
                src={displayImage}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
          </div>

          {/* Right: Product Details */}
          <div className="w-full md:w-1/2 flex flex-col space-y-8">
            <div className="space-y-4">
              <span className="text-sm font-bold uppercase tracking-widest text-brand-primary">
                {product.brand}
              </span>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
                {product.name}
              </h1>
              
              <div className="flex items-center gap-4">
                {product.inStock ? (
                  <span className="inline-flex items-center rounded-full bg-success/15 px-3 py-1 text-sm font-semibold text-success">
                    In Stock
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-destructive/15 px-3 py-1 text-sm font-semibold text-destructive">
                    Out of Stock
                  </span>
                )}
                <span className="text-sm text-muted-foreground">
                  Category: {product.category}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline gap-4">
                <span className="text-4xl font-black text-foreground">
                  ${(product.price).toFixed(2)}
                </span>
                <span className="text-lg text-muted-foreground line-through">
                  ${(product.price * 1.2).toFixed(2)}
                </span>
              </div>
              <p className="text-sm font-medium text-brand-accent">
                Inclusive of all taxes
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-lg text-foreground">Description</h3>
              <p className="text-muted-foreground leading-relaxed">
                {product.description}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t border-border">
              <Button 
                size="lg" 
                className="w-full sm:w-1/2 h-14 text-base font-bold bg-muted text-foreground hover:bg-muted/80 shadow-none border border-border"
                disabled={!product.inStock}
              >
                <ShoppingCart className="mr-2 h-5 w-5" />
                Add to Cart
              </Button>
              <Button 
                size="lg" 
                className="w-full sm:w-1/2 h-14 text-base font-bold bg-brand-accent text-white hover:bg-brand-primary transition-all shadow-md"
                disabled={!product.inStock}
              >
                <Zap className="mr-2 h-5 w-5" />
                Buy Now
              </Button>
            </div>

            {/* Value Props */}
            <div className="grid grid-cols-2 gap-4 pt-6 mt-6">
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <div className="p-2 rounded-full bg-elevated border border-border">
                  <ShieldCheck className="h-4 w-4 text-brand-primary" />
                </div>
                1 Year Warranty
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <div className="p-2 rounded-full bg-elevated border border-border">
                  <Truck className="h-4 w-4 text-brand-primary" />
                </div>
                Free Delivery
              </div>
            </div>
          </div>
          
        </div>
      </main>
    </div>
  );
}
