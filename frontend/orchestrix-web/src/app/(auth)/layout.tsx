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
        className="absolute inset-0"
        style={{ background: 'linear-gradient(160deg, #0a0e1a 0%, #0f1729 40%, #111827 100%)' }}
        aria-hidden="true"
      />

      {/* Primary ambient glow — brand accent, top-left */}
      <div
        className="pointer-events-none absolute -top-32 -left-32 h-[600px] w-[600px] rounded-full opacity-20"
        style={{
          background:
            'radial-gradient(circle, #6C5CE7 0%, transparent 65%)',
          filter: 'blur(60px)',
        }}
        aria-hidden="true"
      />

      {/* Secondary ambient glow — brand primary, bottom-right */}
      <div
        className="pointer-events-none absolute -bottom-48 -right-32 h-[500px] w-[500px] rounded-full opacity-15"
        style={{
          background:
            'radial-gradient(circle, #1E2A78 0%, transparent 65%)',
          filter: 'blur(80px)',
        }}
        aria-hidden="true"
      />

      {/* Subtle grid overlay for texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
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
