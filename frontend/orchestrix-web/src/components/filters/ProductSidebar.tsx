"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";

const CATEGORIES = [
  "Electronics",
  "Fashion",
  "Home & Kitchen",
  "Toys & Games",
  "Mobiles",
  "Appliances",
  "Beauty & Personal Care",
  "Sports & Outdoors",
  "Furniture",
];

const CATEGORY_BRANDS: Record<string, string[]> = {
  "Electronics": ["Apple", "Samsung", "Google", "OnePlus", "Xiaomi", "Dell", "Lenovo", "ASUS", "Microsoft", "Sony", "Sonos", "Sennheiser", "JBL", "DJI", "Logitech", "Keychron", "Meta", "Elgato", "Anker", "GoPro", "Amazon", "NVIDIA", "BenQ"],
  "Fashion": ["Levi's", "Ralph Lauren", "Nike", "Hugo Boss", "Carhartt WIP", "Zara", "Reformation", "COS", "New Balance", "Birkenstock", "Adidas", "Fjallraven", "Herschel", "Ray-Ban", "Fossil", "Timex"],
  "Home & Kitchen": ["Breville", "Dyson", "Instant Pot", "Vitamix", "Philips", "Nespresso", "KitchenAid", "IKEA", "West Elm", "Google Nest", "Le Creuset", "Global", "OXO", "Cuisinart", "Anova", "Staub", "Zwilling"],
  "Toys & Games": ["LEGO", "Hasbro", "Funko", "Ravensburger", "Nintendo", "Sony", "Catan Studio", "Fisher-Price", "Melissa & Doug", "Hot Wheels", "Osmo", "Barbie", "VTech"],
  "Mobiles": ["Anker", "Spigen", "Belkin", "Mophie", "SanDisk", "ESR"],
  "Appliances": ["LG", "Samsung", "Sony", "Bosch", "Whirlpool", "De'Longhi", "Ninja", "Bose", "iRobot", "Panasonic", "Dyson", "Eufy"],
  "Beauty & Personal Care": ["Dyson", "La Mer", "Charlotte Tilbury", "Philips", "The Ordinary", "Sol de Janeiro", "Estee Lauder", "Olaplex", "NARS", "Cetaphil", "Fenty Beauty", "Foreo", "Moroccanoil", "Clinique", "Tatcha", "Drunk Elephant"],
  "Sports & Outdoors": ["Peloton", "Garmin", "Coleman", "TRX", "Hydro Flask", "Lululemon", "Osprey", "Bowflex", "Wilson", "Titleist", "Patagonia", "Manduka", "YETI", "Speedo", "Under Armour"],
  "Furniture": ["HAY", "CB2", "IKEA", "Saatva", "Herman Miller", "Article", "Casper", "West Elm", "Muuto", "Floyd"]
};

// Fallback brands when no category is selected
const DEFAULT_BRANDS = ["Apple", "Samsung", "Sony", "Nike", "Dyson", "LG", "LEGO", "Dell"];

export function ProductSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Create a helper to safely update the URL with a new query while preserving others
  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      
      const currentValues = params.get(name)?.split(",") || [];
      if (currentValues.includes(value)) {
        // Remove if exists
        const newValues = currentValues.filter((v) => v !== value);
        if (newValues.length > 0) {
          params.set(name, newValues.join(","));
        } else {
          params.delete(name);
        }
      } else {
        // Add if doesn't exist
        currentValues.push(value);
        // filter out empty strings if any
        params.set(name, currentValues.filter(Boolean).join(","));
      }
      return params.toString();
    },
    [searchParams]
  );

  const toggleFilter = (type: "category" | "brand", value: string) => {
    router.push(`${pathname}?${createQueryString(type, value)}`, {
      scroll: false,
    });
  };

  const selectedCategories = searchParams.get("category")?.split(",").filter(Boolean) || [];
  const selectedBrands = searchParams.get("brand")?.split(",").filter(Boolean) || [];

  let brandsToShow: string[] = [];
  if (selectedCategories.length > 0) {
    const brandSet = new Set<string>();
    selectedCategories.forEach(cat => {
      const brands = CATEGORY_BRANDS[cat];
      if (brands) {
        brands.forEach(b => brandSet.add(b));
      }
    });
    brandsToShow = Array.from(brandSet).sort();
  }
  
  if (brandsToShow.length === 0) {
    brandsToShow = DEFAULT_BRANDS;
  }

  return (
    <div className="w-full flex flex-col space-y-6">
      {/* Categories */}
      <div className="flex flex-col space-y-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Categories
        </h3>
        <div className="flex flex-col space-y-3">
          {CATEGORIES.map((category) => (
            <div key={category} className="flex items-center space-x-2">
              <Checkbox 
                id={`cat-${category}`} 
                checked={selectedCategories.includes(category)}
                onCheckedChange={() => toggleFilter("category", category)}
              />
              <label
                htmlFor={`cat-${category}`}
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                {category}
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="h-[1px] w-full bg-border" />

      {/* Brands */}
      <div className="flex flex-col space-y-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Brands
        </h3>
        <div className="flex flex-col space-y-3">
          {brandsToShow.map((brand) => (
            <div key={brand} className="flex items-center space-x-2">
              <Checkbox 
                id={`brand-${brand}`} 
                checked={selectedBrands.includes(brand)}
                onCheckedChange={() => toggleFilter("brand", brand)}
              />
              <label
                htmlFor={`brand-${brand}`}
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                {brand}
              </label>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
