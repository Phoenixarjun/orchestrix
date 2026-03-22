'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { getProfile, UserProfileResponse } from '@/features/profile/api/profile';
import { PersonalInfoForm } from '@/features/profile/components/PersonalInfoForm';
import { AddressDashboard } from '@/features/profile/components/AddressDashboard';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/Button';
import { User, MapPin, AlertCircle, RotateCcw } from 'lucide-react';

export default function ProfilePage() {
  const router = useRouter();
  const { isHydrated, isAuthenticated, token } = useAuthHydration();

  const [profileData, setProfileData] = useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'personal-info' | 'addresses'>('personal-info');

  const fetchProfile = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setPageError(null);
    const result = await getProfile(token);
    
    if (result.success) {
      setProfileData(result.data);
      setPageError(null);
    } else {
      setPageError(result.message);
      // Still set empty profile so user can fill in info
      setProfileData({
        id: '',
        authId: '',
        firstName: null,
        lastName: null,
        phoneNumber: null,
        profileImageUrl: null,
        addresses: []
      });
    }
    setIsLoading(false);
  }, [token]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated || !token) {
      router.push('/login');
      return;
    }
    fetchProfile();
  }, [isHydrated, isAuthenticated, token, router, fetchProfile]);

  if (!isHydrated || (!isAuthenticated && isHydrated)) {
    return (
      <main className="container mx-auto px-4 py-8 max-w-6xl invisible">
        {/* Invisible shell to prevent flash while redirecting */}
      </main>
    );
  }

  return (
    <main className="container mx-auto px-4 py-8 md:py-12 max-w-6xl min-h-[calc(100vh-4.5rem)]">
      <div className="space-y-8">
        
        {/* Beautiful Dynamic Header */}
        <div className="relative overflow-hidden rounded-3xl border border-border/50 bg-card px-6 py-10 md:px-10 md:py-14 shadow-sm mb-10 group">
          <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/5 via-transparent to-brand-accent/5 opacity-100 transition-opacity duration-700 group-hover:opacity-70" />
          <div className="absolute -top-40 -right-40 h-[500px] w-[500px] rounded-full bg-brand-primary/10 blur-[100px] pointer-events-none" />
          <div className="absolute -bottom-40 -left-40 h-[500px] w-[500px] rounded-full bg-brand-accent/10 blur-[100px] pointer-events-none" />
          
          <div className="relative z-10 flex flex-col md:flex-row gap-6 md:items-center">
             <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-primary to-brand-accent text-primary-foreground shadow-xl ring-1 ring-white/10">
               <User className="h-8 w-8" />
             </div>
             <div>
               <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">My Profile</h1>
               <p className="text-muted-foreground mt-3 text-base md:text-lg max-w-2xl leading-relaxed">
                 Manage your personal information, security preferences, and shipping addresses.
               </p>
             </div>
          </div>
        </div>

        {pageError && (
          <div className="p-4 mb-4 border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900/50 rounded-2xl flex items-start justify-between gap-3 shadow-sm animate-in fade-in slide-in-from-top-2">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-900 dark:text-amber-300">Unable to load profile</p>
                <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">{pageError}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchProfile}
              className="flex-shrink-0 rounded-xl"
            >
              <RotateCcw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </div>
        )}

        {/* Elegant Sidebar Navigation Layout */}
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-12">
          {/* Sidebar Nav */}
          <aside className="w-full lg:w-72 shrink-0">
            <nav className="flex lg:flex-col gap-2 overflow-x-auto pb-4 lg:pb-0 hide-scrollbar rounded-2xl bg-card/60 backdrop-blur-sm border border-border/80 p-3 shadow-sm sticky top-24">
              <button
                onClick={() => setActiveSection('personal-info')}
                className={`flex items-center gap-3.5 px-5 py-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-300 ease-out flex-1 lg:flex-none ${
                  activeSection === 'personal-info'
                    ? 'bg-foreground text-background shadow-lg shadow-foreground/5 scale-100'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground scale-[0.98]'
                }`}
              >
                <User className={`w-5 h-5 transition-transform ${activeSection === 'personal-info' ? 'scale-110' : ''}`} />
                Personal Info
              </button>
              <button
                onClick={() => setActiveSection('addresses')}
                className={`flex items-center gap-3.5 px-5 py-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-300 ease-out flex-1 lg:flex-none ${
                  activeSection === 'addresses'
                    ? 'bg-foreground text-background shadow-lg shadow-foreground/5 scale-100'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground scale-[0.98]'
                }`}
              >
                <MapPin className={`w-5 h-5 transition-transform ${activeSection === 'addresses' ? 'scale-110' : ''}`} />
                Addresses
              </button>
            </nav>
          </aside>

          {/* Main Content Area with Animation */}
          <div className="flex-1 min-w-0">
            {activeSection === 'personal-info' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
                {isLoading ? (
                  <div className="space-y-6 animate-pulse">
                    <div className="space-y-4 rounded-3xl border border-border/50 bg-card p-8 shadow-sm">
                      <Skeleton className="h-8 w-1/3 mb-6 rounded-lg" />
                      <Skeleton className="h-4 w-2/3 mb-8 rounded-lg" />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Skeleton className="h-12 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Skeleton className="h-12 w-[140px] rounded-xl" />
                    </div>
                  </div>
                ) : profileData ? (
                  <div className="bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm">
                    <PersonalInfoForm 
                      initialData={profileData} 
                      onUpdateSuccess={fetchProfile} 
                    />
                  </div>
                ) : null}
              </div>
            )}

            {activeSection === 'addresses' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
                {isLoading ? (
                  <div className="space-y-6 animate-pulse bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm">
                    <div className="flex justify-between items-center mb-8">
                      <div className="space-y-3">
                        <Skeleton className="h-8 w-40 rounded-lg" />
                        <Skeleton className="h-4 w-64 rounded-lg" />
                      </div>
                      <Skeleton className="h-11 w-40 rounded-xl" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-[200px] rounded-2xl border border-border/50 bg-card p-6 shadow-sm">
                          <Skeleton className="h-5 w-32 mb-5 rounded-lg" />
                          <Skeleton className="h-4 w-full mb-3 rounded-lg" />
                          <Skeleton className="h-4 w-3/4 mb-3 rounded-lg" />
                          <Skeleton className="h-4 w-1/2 rounded-lg" />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : profileData ? (
                  <div className="bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm">
                    <AddressDashboard 
                      addresses={profileData.addresses} 
                      onUpdateSuccess={fetchProfile}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
