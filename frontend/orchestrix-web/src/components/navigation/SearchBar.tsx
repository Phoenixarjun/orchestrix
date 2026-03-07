"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useRouter } from "next/navigation";

export function SearchBar() {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const router = useRouter();

  const handleSelect = (val: string) => {
    setOpen(false);
    if (!val) return;
    router.push(`/products?search=${encodeURIComponent(val)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && query.trim()) {
      handleSelect(query.trim());
    }
  };

  return (
    <div className="relative w-full max-w-2xl px-4 md:px-8 group z-50">
      <Command 
        className={`rounded-md border bg-elevated transition-all focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 focus-within:outline-none focus-within:ring-0 ${open ? 'border-border shadow-md overflow-visible' : 'border-border/50 shadow-sm overflow-hidden'}`}
        shouldFilter={false}
      >
        <CommandInput 
          placeholder="Search for Products, Brands and More..." 
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          value={query}
          onValueChange={setQuery}
          onKeyDown={handleKeyDown}
          className="h-10 cursor-text outline-none focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:outline-none border-none focus:border-none ring-0 w-full bg-transparent"
        />
        
        {open && (
          <div className="absolute left-4 right-8 top-full mt-1 rounded-md border border-border bg-card shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2">
            <CommandList className="max-h-[300px] overflow-y-auto w-full">
              <CommandEmpty>No results found.</CommandEmpty>

              {query.trim().length > 0 && (
                <CommandGroup heading="Search" className="text-muted-foreground p-2">
                  <CommandItem onSelect={() => handleSelect(query.trim())} className="flex items-center gap-2 cursor-pointer hover:bg-hover hover:text-foreground">
                    <Search className="h-4 w-4 mr-2" />
                    <span className="font-semibold text-foreground truncate">Search for "{query}"</span>
                  </CommandItem>
                </CommandGroup>
              )}

              <CommandGroup heading="Recent Searches" className="text-muted-foreground p-2">
                <CommandItem onSelect={() => handleSelect("gaming laptops")} className="flex items-center gap-2 cursor-pointer hover:bg-hover hover:text-foreground">
                  <span className="truncate">gaming laptops</span>
                </CommandItem>
                <CommandItem onSelect={() => handleSelect("mechanical keyboard")} className="flex items-center gap-2 cursor-pointer hover:bg-hover hover:text-foreground">
                  <span className="truncate">mechanical keyboard</span>
                </CommandItem>
              </CommandGroup>

              <CommandGroup heading="Trending" className="text-muted-foreground p-2">
                <CommandItem onSelect={() => handleSelect("mobiles")} className="flex items-center gap-2 cursor-pointer hover:bg-hover hover:text-foreground">
                  <span className="font-medium text-foreground truncate">Mobiles</span>
                </CommandItem>
                <CommandItem onSelect={() => handleSelect("shoes")} className="flex items-center gap-2 cursor-pointer hover:bg-hover hover:text-foreground">
                  <span className="font-medium text-foreground truncate">Shoes</span>
                </CommandItem>
                <CommandItem onSelect={() => handleSelect("electronics")} className="flex items-center gap-2 cursor-pointer hover:bg-hover hover:text-foreground">
                  <span className="font-medium text-foreground truncate">Electronics</span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </div>
        )}
      </Command>
    </div>
  );
}
