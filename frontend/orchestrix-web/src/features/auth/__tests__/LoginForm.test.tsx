import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { LoginForm } from '@/components/auth/LoginForm';
import { useAuthStore } from '@/features/auth/store/authStore';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({
    push: jest.fn(),
  })),
}));

jest.mock('@/lib/api/auth', () => ({
  loginAction: jest.fn(),
}));

import { loginAction } from '@/lib/api/auth';

describe('LoginForm Integration Tests', () => {
  const mockPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      token: null,
      user: null,
      isAuthenticated: false,
      profileImageUrl: null,
    });
    (require('next/navigation').useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
  });

  it('shows validation errors when submitting empty form', async () => {
    render(<LoginForm />);

    const submitButton = screen.getByRole('button', { name: /sign in/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('successfully logs in and updates auth store', async () => {
    const validJwtToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwidXNlcm5hbWUiOiJKb2huRG9lIiwicm9sZSI6IkFkbWluIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    
    (loginAction as jest.Mock).mockResolvedValue({ 
      success: true, 
      token: validJwtToken,
      role: 'ROLE_CUSTOMER'
    });

    render(<LoginForm />);

    const emailInput = screen.getByPlaceholderText(/you@example\.com/i);
    const passwordInput = screen.getByPlaceholderText(/enter your password/i);
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /signing in.../i })).toBeInTheDocument();
    });

    await waitFor(
      () => {
        const authState = useAuthStore.getState();
        expect(authState.isAuthenticated).toBe(true);
        expect(authState.user).not.toBeNull();
      },
      { timeout: 2000 }
    );
  });

  it('displays error message on failed login', async () => {
    (loginAction as jest.Mock).mockResolvedValue({ 
      success: false, 
      message: 'Invalid email or password' 
    });

    render(<LoginForm />);

    const emailInput = screen.getByPlaceholderText(/you@example\.com/i);
    const passwordInput = screen.getByPlaceholderText(/enter your password/i);
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    fireEvent.change(emailInput, { target: { value: 'wrong@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'wrongpassword' } });
    fireEvent.click(submitButton);

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      },
      { timeout: 2000 }
    );

    expect(screen.getByText(/invalid email or password/i)).toBeInTheDocument();
  });
});