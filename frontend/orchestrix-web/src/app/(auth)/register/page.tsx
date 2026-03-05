import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/AuthCard';
import { RegisterForm } from '@/components/auth/RegisterForm';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create your Orchestrix account to start shopping and tracking orders.',
};

/**
 * Register Page — Server Component
 * Route: /register
 * Auth: Public (no token required)
 */
export default function RegisterPage() {
  return (
    <AuthCard
      title="Create your account"
      subtitle="Join Orchestrix to start your journey"
    >
      <RegisterForm />
    </AuthCard>
  );
}
