"use client"

import Link from "next/link";
import Image from "next/image";
import { Search, ShoppingCart, User, Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { SearchBar } from "@/components/navigation/SearchBar";

export function Navbar() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-3 sm:py-4 min-h-[4.5rem] flex items-center justify-between gap-4">
        {/* Left: Mobile Menu & Logo */}
        <div className="flex items-center gap-2 md:gap-4 shrink-0">
          <button 
            className="md:hidden p-2 text-foreground"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle mobile menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          
          <Link href="/" className="flex items-center space-x-2 w-32 md:w-36">
            {mounted ? (
              <Image 
                src={theme === "light" ? "/LogoWhite.png" : "/LogoDark.png"} 
                alt="Orchestrix Logo" 
                width={160} 
                height={40} 
                priority 
                className="object-contain"
              />
            ) : (
              <div className="w-[160px] h-[40px] opacity-0" />
            )}
          </Link>
        </div>

        {/* Center: Search (Hidden on Mobile) */}
        <div className="hidden md:flex flex-1 max-w-2xl px-4 lg:px-8">
          <SearchBar />
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 md:gap-4">
          {mounted && (
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-2 rounded-md hover:bg-muted text-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          )}
          
          <Link href="/cart" className="relative p-2 rounded-md hover:bg-muted text-foreground">
            <ShoppingCart className="h-5 w-5" />
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-brand-accent animate-pulse" />
          </Link>
          
          <Link href="/auth/login" className="p-2 rounded-md hover:bg-muted hidden sm:flex text-foreground">
            <User className="h-5 w-5" />
          </Link>
        </div>
      </div>

      {/* Mobile Menu Dropdown (Mocking Sheet for now) */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-16 left-0 w-full bg-background border-b border-border shadow-lg z-50">
          <nav className="flex flex-col p-4 space-y-4">
            <Link href="/products?category=Electronics" className="text-sm font-medium transition-colors text-foreground hover:text-primary">Electronics</Link>
            <Link href="/products?category=Fashion" className="text-sm font-medium transition-colors text-foreground hover:text-primary">Fashion</Link>
            <Link href="/products?category=Home%20%26%20Garden" className="text-sm font-medium transition-colors text-foreground hover:text-primary">Home & Garden</Link>
            <Link href="/products?category=Gaming" className="text-sm font-medium transition-colors text-foreground hover:text-primary">Gaming</Link>
          </nav>
        </div>
      )}
    </header>
  );
}
