import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/AuthCard';
import { LoginForm } from '@/components/auth/LoginForm';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your Orchestrix account to manage orders and access the platform.',
};

/**
 * Login Page — Server Component
 * Route: /login
 * Auth: Public (no token required)
 */
export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to your Orchestrix account"
    >
      <LoginForm />
    </AuthCard>
  );
}
