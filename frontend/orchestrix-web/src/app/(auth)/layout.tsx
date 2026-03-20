/**
 * Auth Route Group Layout
 * Applies to: /login, /register
 * Server Component — zero overhead.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-12"
      aria-label="Authentication"
    >
      {/* Base deep background */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 dark:from-[#0a0e1a] dark:via-[#0f1729] dark:to-[#111827]"
        aria-hidden="true"
      />

      {/* Primary ambient glow — brand accent, top-left */}
      <div
        className="pointer-events-none absolute -top-32 -left-32 h-[600px] w-[600px] rounded-full opacity-10 dark:opacity-20 blur-[60px] bg-[radial-gradient(circle,#6C5CE7_0%,transparent_65%)]"
        aria-hidden="true"
      />

      {/* Secondary ambient glow — brand primary, bottom-right */}
      <div
        className="pointer-events-none absolute -bottom-48 -right-32 h-[500px] w-[500px] rounded-full opacity-10 dark:opacity-15 blur-[80px] bg-[radial-gradient(circle,#1E2A78_0%,transparent_65%)]"
        aria-hidden="true"
      />

      {/* Subtle grid overlay for texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03] dark:opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      {/* Card container */}
      <div className="relative z-10 w-full max-w-md">{children}</div>

      {/* Bottom branding */}
      <p className="relative z-10 mt-8 text-xs text-text-disabled">
        © {new Date().getFullYear()} Orchestrix. All rights reserved.
      </p>
    </main>
  );
}
