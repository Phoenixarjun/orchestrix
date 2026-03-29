import type { Metadata } from 'next';
import { Inter, Geist } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { Navbar } from '@/components/layout/Navbar';
import { ToastProvider } from '@/components/toast/ToastProvider';
import { cn } from "@/lib/utils";
import { AIChatWidget } from '@/features/chat/components/AIChatWidget';

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Orchestrix',
    template: '%s | Orchestrix',
  },
  description:
    'Orchestrix — A reliability-first distributed commerce platform. Engineered for scale.',
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("dark", "font-sans", geist.variable)} suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased bg-background text-foreground min-h-screen flex flex-col`}>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <ToastProvider>
            <Navbar />
            <main className="flex-1">
              {children}
            </main>
            <AIChatWidget />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
