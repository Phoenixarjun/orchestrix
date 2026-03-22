'use client';

import { useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function UnauthorizedPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center">
        <div className="flex justify-center mb-6">
          <div className="relative">
            <div className="absolute inset-0 bg-red-500/20 blur-xl rounded-full" />
            <div className="relative bg-card border border-red-500/20 w-24 h-24 rounded-full flex items-center justify-center shadow-lg">
              <ShieldAlert className="w-12 h-12 text-red-500" />
            </div>
          </div>
        </div>
        
        <h1 className="text-3xl font-extrabold text-foreground mb-3 tracking-tight">Access Denied</h1>
        <p className="text-muted-foreground mb-8 text-lg">
          You don&apos;t have permission to access this page. Please contact your administrator if you believe this is a mistake.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button 
            variant="outline" 
            onClick={() => router.back()}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </Button>
          <Button 
            onClick={() => router.push('/')}
            className="gap-2 bg-brand-primary hover:bg-brand-primary/90 text-primary-foreground"
          >
            <Home className="w-4 h-4" />
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
}
