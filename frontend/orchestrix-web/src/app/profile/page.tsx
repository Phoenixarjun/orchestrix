'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { getProfile, UserProfileResponse } from '@/features/profile/api/profile';
import { PersonalInfoForm } from '@/features/profile/components/PersonalInfoForm';
import { AddressDashboard } from '@/features/profile/components/AddressDashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/Button';
import { User, MapPin, AlertCircle, RotateCcw } from 'lucide-react';

export default function ProfilePage() {
  const router = useRouter();
  const { isHydrated, isAuthenticated, token } = useAuthHydration();

  const [profileData, setProfileData] = useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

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
    // 1. Wait for hydration to complete
    if (!isHydrated) return;

    // 2. Protect route: Redirect if not authenticated
    if (!isAuthenticated || !token) {
      router.push('/login');
      return;
    }

    // 3. Fetch profile data
    fetchProfile();
  }, [isHydrated, isAuthenticated, token, router, fetchProfile]);

  // Loading States
  if (!isHydrated || (!isAuthenticated && isHydrated)) {
    return (
      <main className="container mx-auto px-4 py-8 max-w-5xl invisible">
        {/* Invisible shell to prevent flash while redirecting */}
      </main>
    );
  }

  return (
    <main className="container mx-auto px-4 py-8 md:py-12 max-w-5xl min-h-[calc(100vh-4.5rem)]">
      <div className="space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">My Profile</h1>
          <p className="text-muted-foreground mt-2">
            Manage your personal information, security preferences, and shipping addresses.
          </p>
        </div>

        {/* Content Tabs */}
        {pageError && (
          <div className="p-4 mb-4 border border-amber-200 bg-amber-50 rounded-xl flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-900">Unable to load profile</p>
                <p className="text-sm text-amber-700 mt-1">{pageError}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchProfile}
              className="flex-shrink-0"
            >
              <RotateCcw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </div>
        )}

        <Tabs defaultValue="personal-info" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2 mb-8 bg-muted/50 p-1 rounded-xl">
            <TabsTrigger value="personal-info" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all">
              <User className="w-4 h-4 mr-2" />
              Personal Info
            </TabsTrigger>
            <TabsTrigger value="addresses" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all">
              <MapPin className="w-4 h-4 mr-2" />
              Addresses
            </TabsTrigger>
          </TabsList>

          <div className="mt-4">
            <TabsContent value="personal-info" className="focus-visible:outline-none focus-visible:ring-0 mt-0">
              {isLoading ? (
                <div className="space-y-6 animate-pulse">
                  <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
                    <Skeleton className="h-6 w-1/4 mb-4" />
                    <Skeleton className="h-4 w-2/4 mb-6" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Skeleton className="h-10 w-[120px]" />
                  </div>
                </div>
              ) : profileData ? (
                <PersonalInfoForm 
                  initialData={profileData} 
                  onUpdateSuccess={fetchProfile} 
                />
              ) : null}
            </TabsContent>

            <TabsContent value="addresses" className="focus-visible:outline-none focus-visible:ring-0 mt-0">
              {isLoading ? (
                <div className="space-y-6 animate-pulse">
                  <div className="flex justify-between items-center mb-6">
                    <div className="space-y-2">
                      <Skeleton className="h-6 w-32" />
                      <Skeleton className="h-4 w-48" />
                    </div>
                    <Skeleton className="h-10 w-40 rounded-md" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-[180px] rounded-xl border border-border bg-card p-5">
                        <Skeleton className="h-4 w-24 mb-4" />
                        <Skeleton className="h-3 w-full mb-2" />
                        <Skeleton className="h-3 w-3/4 mb-2" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : profileData ? (
                <AddressDashboard 
                  addresses={profileData.addresses} 
                  onUpdateSuccess={fetchProfile}
                />
              ) : null}
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </main>
  );
}
