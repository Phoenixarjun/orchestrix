import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LoginForm } from '../../../components/auth/LoginForm';
import { useRouter } from 'next/navigation';

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock API Call
jest.mock('@/lib/api/auth', () => ({
  loginAction: jest.fn(),
}));
import { loginAction } from '@/lib/api/auth';

describe('LoginForm', () => {
  const mockPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
  });

  it('shows validation errors when submitting empty fields', async () => {
    render(<LoginForm />);
    
    const submitBtn = screen.getByRole('button', { name: /sign in/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Email is required\./i)).toBeInTheDocument();
      expect(screen.getByText(/Password is required\./i)).toBeInTheDocument();
    });
  });

  it('calls loginAction and redirects on successful submission', async () => {
    (loginAction as jest.Mock).mockResolvedValue({ success: true, token: 'test-token' });

    render(<LoginForm />);

    fireEvent.change(screen.getByPlaceholderText(/you@example\.com/i), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/Enter your password/i), { target: { value: 'password123!' } });
    
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(loginAction).toHaveBeenCalledWith({ email: 'test@example.com', password: 'password123!' });
    });
  });
});
