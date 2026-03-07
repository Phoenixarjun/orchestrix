"use client";

import Link from "next/link";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { 
  Laptop, Shirt, Utensils, Sparkles, 
  Dumbbell, BookOpen, Gamepad2, Tv, 
  Heart, Sofa, ShoppingCart, CarFront, 
  Smartphone, Bike, Cat, Camera
} from "lucide-react";

const CATEGORIES = [
  { label: "Mobiles", icon: Smartphone, query: "Mobiles" },
  { label: "Electronics", icon: Laptop, query: "Electronics" },
  { label: "Fashion", icon: Shirt, query: "Fashion" },
  { label: "Home", icon: Sofa, query: "Home & Kitchen" },
  { label: "Beauty", icon: Sparkles, query: "Beauty & Personal Care" },
  { label: "Sports", icon: Dumbbell, query: "Sports & Outdoors" },
  { label: "Toys", icon: Gamepad2, query: "Toys & Games" },
  { label: "Appliances", icon: Tv, query: "Appliances" },
  { label: "Pets", icon: Cat, query: "Pet Supplies" },
  { label: "Groceries", icon: ShoppingCart, query: "Groceries" },
  { label: "Auto", icon: CarFront, query: "Automotive" },
  { label: "Bikes", icon: Bike, query: "2-Wheelers" },
];

export function CategoryRibbon() {
  return (
    <div className="w-full border-b border-border bg-background shadow-xs">
      <div className="container mx-auto px-4 lg:px-8">
        <ScrollArea className="w-full whitespace-nowrap">
          <div className="flex w-max items-center justify-between gap-6 py-3 px-2">
            {CATEGORIES.map((cat) => (
              <Link 
                key={cat.query} 
                href={`/products?category=${cat.query}`}
                className="group flex flex-col items-center justify-center gap-1 min-w-[64px] transition-all hover:scale-105"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-elevated border border-transparent group-hover:border-primary/30 group-hover:bg-hover transition-colors">
                  <cat.icon className="h-6 w-6 text-foreground group-hover:text-brand-accent transition-colors" />
                </div>
                <span className="text-xs font-medium text-foreground">{cat.label}</span>
              </Link>
            ))}
          </div>
          <ScrollBar orientation="horizontal" className="invisible" />
        </ScrollArea>
      </div>
    </div>
  );
}
