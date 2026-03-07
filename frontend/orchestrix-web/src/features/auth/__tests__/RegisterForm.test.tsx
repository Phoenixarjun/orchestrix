import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RegisterForm } from '../../../components/auth/RegisterForm';
import { useRouter } from 'next/navigation';

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock API Call
jest.mock('@/lib/api/auth', () => ({
  registerAction: jest.fn(),
}));

describe('RegisterForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      push: jest.fn(),
    });
  });

  it('shows validation error when passwords do not match', async () => {
    render(<RegisterForm />);
    
    // Fill in basic details
    fireEvent.change(screen.getByPlaceholderText(/you@example\.com/i), { target: { value: 'test@example.com' } });
    
    // Mismatched passwords
    fireEvent.change(screen.getByPlaceholderText(/Create a strong password/i), { target: { value: 'password123!' } });
    fireEvent.change(screen.getByPlaceholderText(/Repeat your password/i), { target: { value: 'passwordXYZ!' } });
    
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Passwords do not match\./i)).toBeInTheDocument();
    });
  });
});
