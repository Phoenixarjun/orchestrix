"use client"

import Link from "next/link";
import Image from "next/image";
import { Search, ShoppingCart, User, Menu, Moon, Sun, LogOut, ShieldCheck, HelpCircle, MessageSquare } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { SearchBar } from "@/components/navigation/SearchBar";
import { useAuthHydration, useAuthStore } from "@/features/auth/store/authStore";
import { useCartHydration } from "@/features/cart/store/cartStore";
import { getProfile } from "@/features/profile/api/profile";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Navbar() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // ── Individual selectors prevent the entire Navbar from re-rendering on
  //    any auth-state change (e.g. a profileImageUrl update won't re-render
  //    code paths that only check isAuthenticated).
  const isHydrated  = useAuthHydration().isHydrated;
  const token       = useAuthStore((s) => s.token);
  const user        = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout      = useAuthStore((s) => s.logout);
  const profileImageUrl    = useAuthStore((s) => s.profileImageUrl);
  const setProfileImageUrl = useAuthStore((s) => s.setProfileImageUrl);

  const { totalItems, isHydrated: isCartHydrated, clearCart: clearCartAsync } = useCartHydration();
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch full profile when user authenticates to get profileImageUrl
  useEffect(() => {
    if (isHydrated && isAuthenticated && token && !profileImageUrl) {
      setIsLoadingProfile(true);
      getProfile(token).then((result) => {
        if (result.success && result.data.profileImageUrl) {
          setProfileImageUrl(result.data.profileImageUrl);
        }
        setIsLoadingProfile(false);
      });
    }
  }, [isHydrated, isAuthenticated, token, profileImageUrl, setProfileImageUrl]);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background">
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
        {isHydrated && isAuthenticated && (
          <div className="hidden md:flex flex-1 max-w-2xl px-4 lg:px-8">
            <SearchBar />
          </div>
        )}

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
            {isCartHydrated && totalItems > 0 && (
              <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold rounded-full bg-brand-accent text-white">
                {totalItems > 99 ? "99+" : totalItems}
              </span>
            )}
          </Link>
          
          {/* AUTHENTICATION UI */}
          {!isHydrated ? (
            <Skeleton className="h-8 w-8 rounded-full" />
          ) : isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={profileImageUrl || ""} alt={user?.email || "User"} />
                    <AvatarFallback className="bg-brand-primary text-primary-foreground">
                      {user?.email?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 p-2 rounded-xl shadow-lg border-border" align="end" forceMount>
                <DropdownMenuLabel className="font-normal p-3">
                  <div className="flex flex-col space-y-1.5">
                    <p className="text-sm font-semibold leading-none text-foreground">Account</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user?.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="p-3 cursor-pointer rounded-md transition-colors hover:bg-muted focus:bg-muted">
                  <Link href="/profile">
                    <User className="mr-3 h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">My Profile</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="p-3 cursor-pointer rounded-md transition-colors hover:bg-muted focus:bg-muted">
                  <Link href="/orders">
                     <ShoppingCart className="mr-3 h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Orders</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="p-3 cursor-pointer rounded-md transition-colors hover:bg-muted focus:bg-muted">
                  <Link href="/help">
                    <HelpCircle className="mr-3 h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Help & Support</span>
                  </Link>
                </DropdownMenuItem>
                {user?.role === 'ROLE_ADMIN' && (
                  <>
                    <DropdownMenuSeparator className="my-1" />
                    <DropdownMenuItem asChild className="p-3 cursor-pointer rounded-md transition-colors hover:bg-brand-accent/10 focus:bg-brand-accent/10">
                      <Link href="/admin-dashboard/products" className="flex items-center justify-between w-full">
                        <div className="flex items-center">
                          <ShieldCheck className="mr-3 h-4 w-4 text-brand-accent" />
                          <span className="font-semibold text-brand-accent">Admin Panel</span>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-brand-accent/15 text-brand-accent">
                          Admin
                        </span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                {(user?.role === 'ROLE_BPO' || user?.role === 'BPO') && (
                  <>
                    <DropdownMenuSeparator className="my-1" />
                    <DropdownMenuItem asChild className="p-3 cursor-pointer rounded-md transition-colors hover:bg-brand-primary/10 focus:bg-brand-primary/10">
                      <Link href="/bpo-dashboard" className="flex items-center justify-between w-full">
                        <div className="flex items-center">
                          <MessageSquare className="mr-3 h-4 w-4 text-brand-primary" />
                          <span className="font-semibold text-brand-primary">BPO Dashboard</span>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-brand-primary/15 text-brand-primary">
                          Agent
                        </span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuItem onClick={() => {
                  logout();
                  window.location.href = '/login';
                }} className="p-3 cursor-pointer rounded-md text-status-error focus:text-status-error focus:bg-status-error/10 hover:bg-status-error/10 transition-colors">
                  <LogOut className="mr-3 h-4 w-4" />
                  <span className="font-medium">Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign In</Link>
              </Button>
              <Button asChild size="sm" className="bg-brand-primary hover:bg-brand-primary/90 text-primary-foreground">
                <Link href="/register">Register</Link>
              </Button>
            </div>
          )}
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
            {isAuthenticated && (
              <>
                <Link href="/help" className="flex items-center gap-2 text-sm font-medium text-foreground hover:text-primary">
                  <HelpCircle className="h-4 w-4" />
                  Help & Support
                </Link>
              </>
            )}
            {isAuthenticated && user?.role === 'ROLE_ADMIN' && (
              <>
                <div className="border-t border-border pt-2" />
                <Link
                  href="/admin-dashboard/products"
                  className="flex items-center gap-2 text-sm font-semibold text-brand-accent transition-colors"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin Panel
                  <span className="ml-auto text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-brand-accent/15">
                    Admin
                  </span>
                </Link>
              </>
            )}
            {isAuthenticated && (user?.role === 'ROLE_BPO' || user?.role === 'BPO') && (
              <>
                <div className="border-t border-border pt-2" />
                <Link
                  href="/bpo-dashboard"
                  className="flex items-center gap-2 text-sm font-semibold text-brand-primary transition-colors"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <MessageSquare className="h-4 w-4" />
                  BPO Dashboard
                  <span className="ml-auto text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-brand-primary/15">
                    Agent
                  </span>
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
