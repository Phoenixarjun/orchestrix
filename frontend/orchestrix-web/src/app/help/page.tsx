'use client';

import { useEffect, useState } from 'react';
import { Headphones, MessageSquare, Ticket, HelpCircle, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useBpoStore } from '@/features/bpo';
import { useToast } from '@/components/toast/ToastProvider';
import { CreateTicketForm } from '@/features/bpo/components/CreateTicketForm';
import { MyTicketsTable } from '@/features/bpo/components/MyTicketsTable';
import { HelpCenterFAQ } from '@/features/bpo/components/HelpCenterFAQ';
import { CreateTicketRequest } from '@/features/bpo/types/bpo.types';
import { useRouter } from 'next/navigation';
import { useAuthHydration } from '@/features/auth/store/authStore';

export default function HelpCenterPage() {
  const router = useRouter();
  const { isHydrated, isAuthenticated } = useAuthHydration();

  const { myTickets, myTicketsLoading, fetchMyTickets, createTicket } = useBpoStore();
  const { showToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('submit');

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    fetchMyTickets();
  }, [isHydrated, isAuthenticated, router, fetchMyTickets]);

  // Auto-refresh tickets when tab changes to 'my-tickets'
  useEffect(() => {
    if (!isHydrated || !isAuthenticated) return;
    if (activeTab === 'my-tickets') {
      fetchMyTickets();
    }
  }, [activeTab, isHydrated, isAuthenticated, fetchMyTickets]);

  const handleCreateTicket = async (data: CreateTicketRequest) => {
    setIsSubmitting(true);
    const success = await createTicket(data);
    setIsSubmitting(false);
    return success;
  };

  if (!isHydrated || (!isAuthenticated && isHydrated)) {
    return (
      <div className="min-h-[calc(100vh-4.5rem)] bg-background pb-12 invisible">
        {/* Invisible shell to prevent flash while redirecting */}
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4.5rem)] bg-background pb-12">
      <div className="container mx-auto px-4 py-8 md:py-12 max-w-7xl">
        
        {/* Beautiful Dynamic Header */}
        <div className="relative overflow-hidden rounded-3xl border border-border/50 bg-card px-6 py-10 md:px-10 md:py-14 shadow-sm mb-10 group">
          <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/5 via-transparent to-brand-accent/5 opacity-100 transition-opacity duration-700 group-hover:opacity-70" />
          <div className="absolute -top-40 -right-40 h-[500px] w-[500px] rounded-full bg-brand-primary/10 blur-[100px] pointer-events-none" />
          <div className="absolute -bottom-40 -left-40 h-[500px] w-[500px] rounded-full bg-brand-accent/10 blur-[100px] pointer-events-none" />
          
          <div className="relative z-10 flex flex-col md:flex-row gap-6 md:items-center">
             <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-primary to-brand-accent text-primary-foreground shadow-xl ring-1 ring-white/10">
               <Headphones className="h-8 w-8" />
             </div>
             <div>
               <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">Help Center</h1>
               <p className="text-muted-foreground mt-3 text-base md:text-lg max-w-2xl leading-relaxed">
                 Get help with your orders, payments, or any other inquiries. Our support team is here for you.
               </p>
             </div>
          </div>
        </div>

        {/* Elegant Sidebar Navigation Layout */}
        <div className="flex flex-col xl:flex-row gap-8 lg:gap-12">
          {/* Sidebar Nav */}
          <aside className="w-full xl:w-72 shrink-0">
            <nav className="flex xl:flex-col gap-2 overflow-x-auto pb-4 xl:pb-0 hide-scrollbar rounded-2xl bg-card/60 backdrop-blur-sm border border-border/80 p-3 shadow-sm xl:sticky xl:top-24">
              <button
                onClick={() => setActiveTab('submit')}
                className={`flex items-center gap-3.5 px-5 py-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-300 ease-out flex-1 xl:flex-none ${
                  activeTab === 'submit'
                    ? 'bg-foreground text-background shadow-lg shadow-foreground/5 scale-100'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground scale-[0.98]'
                }`}
              >
                <MessageSquare className={`w-5 h-5 transition-transform ${activeTab === 'submit' ? 'scale-110' : ''}`} />
                Submit Ticket
              </button>
              
              <button
                onClick={() => setActiveTab('my-tickets')}
                className={`flex items-center justify-between gap-3.5 px-5 py-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-300 ease-out flex-1 xl:flex-none ${
                  activeTab === 'my-tickets'
                    ? 'bg-foreground text-background shadow-lg shadow-foreground/5 scale-100'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground scale-[0.98]'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Ticket className={`w-5 h-5 transition-transform ${activeTab === 'my-tickets' ? 'scale-110' : ''}`} />
                  My Tickets
                </div>
                {myTickets.length > 0 && (
                  <span className={`ml-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold border shadow-sm transition-colors ${
                    activeTab === 'my-tickets' 
                      ? 'bg-background text-foreground border-transparent' 
                      : 'bg-card text-brand-accent border-brand-accent/20'
                  }`}>
                    {myTickets.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('faq')}
                className={`flex items-center gap-3.5 px-5 py-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-300 ease-out flex-1 xl:flex-none ${
                  activeTab === 'faq'
                    ? 'bg-foreground text-background shadow-lg shadow-foreground/5 scale-100'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground scale-[0.98]'
                }`}
              >
                <HelpCircle className={`w-5 h-5 transition-transform ${activeTab === 'faq' ? 'scale-110' : ''}`} />
                FAQ
              </button>
            </nav>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 min-w-0">
            {activeTab === 'submit' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
                <div className="grid gap-8 lg:grid-cols-3">
                  {/* Form */}
                  <div className="lg:col-span-2">
                    <div className="bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm">
                      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-8 flex items-center gap-3">
                        <MessageSquare className="w-6 h-6 text-brand-primary" />
                        Submit a Support Ticket
                      </h2>
                      <CreateTicketForm
                        onSubmit={handleCreateTicket}
                        isSubmitting={isSubmitting}
                      />
                    </div>
                  </div>

                  {/* Sidebar Info */}
                  <div className="space-y-6">
                    <div className="bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-brand-accent/5 rounded-bl-[100px] pointer-events-none transition-transform duration-500 group-hover:scale-110" />
                      <h3 className="text-base font-bold text-foreground mb-6">What happens next?</h3>
                      <ul className="space-y-5 text-sm text-muted-foreground">
                        <li className="flex items-start gap-4">
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 border border-brand-accent/20 text-xs font-bold text-brand-accent shadow-sm">1</span>
                          <span className="leading-relaxed pt-1">Our support team reviews your ticket within 24 hours</span>
                        </li>
                        <li className="flex items-start gap-4">
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 border border-brand-accent/20 text-xs font-bold text-brand-accent shadow-sm">2</span>
                          <span className="leading-relaxed pt-1">We may reach out to you if we need any additional information</span>
                        </li>
                        <li className="flex items-start gap-4">
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 border border-brand-accent/20 text-xs font-bold text-brand-accent shadow-sm">3</span>
                          <span className="leading-relaxed pt-1">You&apos;ll receive continuous updates on your ticket status</span>
                        </li>
                      </ul>
                    </div>

                    <div className="bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-bl-[100px] pointer-events-none transition-transform duration-500 group-hover:scale-110" />
                      <h3 className="text-base font-bold text-foreground mb-6">Tips for faster resolution</h3>
                      <ul className="space-y-4 text-sm text-muted-foreground">
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">Include your order ID if related to a purchase</span>
                        </li>
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">Describe the issue in detailed steps</span>
                        </li>
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">Attach clean screenshots if applicable</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'my-tickets' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
                <div className="bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm">
                  <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div>
                      <h2 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-3">
                         <Ticket className="w-6 h-6 text-brand-primary" />
                         Your Support Tickets
                      </h2>
                      <p className="text-sm text-muted-foreground mt-2">
                        View and track the status of your submitted tickets securely.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => fetchMyTickets()}
                      disabled={myTicketsLoading}
                      className="gap-2 rounded-xl bg-card border-border hover:bg-muted font-semibold shadow-sm"
                    >
                      <RefreshCw className={`h-4 w-4 ${myTicketsLoading ? 'animate-spin' : ''}`} />
                      Refresh List
                    </Button>
                  </div>
                  <MyTicketsTable
                    tickets={myTickets}
                    isLoading={myTicketsLoading}
                    onRefresh={() => fetchMyTickets()}
                    showCreateButton={false}
                  />
                </div>
              </div>
            )}

            {activeTab === 'faq' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
                <div className="bg-card rounded-3xl border border-border/50 p-6 md:p-8 shadow-sm">
                  <div className="mb-8">
                    <h2 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-3">
                       <HelpCircle className="w-6 h-6 text-brand-primary" />
                       Frequently Asked Questions
                    </h2>
                    <p className="text-sm text-muted-foreground mt-2">
                      Find quick answers to common questions about our platform and services.
                    </p>
                  </div>
                  <HelpCenterFAQ />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
