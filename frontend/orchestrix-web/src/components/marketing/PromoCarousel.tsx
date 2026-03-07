"use client";

import * as React from "react";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";

const PROMOS = [
  {
    id: 1,
    title: "Big Saving Days",
    image: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1200&h=400&fit=crop",
    alt: "Big Saving Days Sale Banner",
  },
  {
    id: 2,
    title: "New Electronics",
    image: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=1200&h=400&fit=crop",
    alt: "New Electronics Banner",
  },
  {
    id: 3,
    title: "Fashion Clearance",
    image: "https://images.unsplash.com/photo-1445205170230-053b83016050?w=1200&h=400&fit=crop",
    alt: "Fashion Clearance Banner",
  },
];

export function PromoCarousel() {
  const plugin = React.useRef(
    Autoplay({ delay: 4000, stopOnInteraction: true })
  );

  return (
    <div className="w-full flex justify-center py-4 bg-background">
      <Carousel
        plugins={[plugin.current]}
        className="w-full max-w-screen-2xl px-4 md:px-8"
        onMouseEnter={plugin.current.stop}
        onMouseLeave={plugin.current.reset}
      >
        <CarouselContent>
          {PROMOS.map((promo) => (
            <CarouselItem key={promo.id}>
              <div className="p-1">
                <Card className="border-0 bg-transparent shadow-none overflow-hidden rounded-xl">
                  <CardContent className="flex aspect-[21/9] md:aspect-[3/1] items-center justify-center p-0 relative">
                    <Image
                      src={promo.image}
                      alt={promo.alt}
                      fill
                      priority={promo.id === 1}
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 1200px"
                    />
                  </CardContent>
                </Card>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        {/* Hidden on very small screens, shown on md+ */}
        <div className="hidden md:block">
          <CarouselPrevious className="left-12 opacity-50 hover:opacity-100 transition-opacity bg-background/80" />
          <CarouselNext className="right-12 opacity-50 hover:opacity-100 transition-opacity bg-background/80" />
        </div>
      </Carousel>
    </div>
  );
}
