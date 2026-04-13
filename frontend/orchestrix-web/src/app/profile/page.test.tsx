import React from 'react';
import { render, screen } from '@testing-library/react';
import ProfilePage from '@/app/profile/page';
import { describe, it, expect } from '@jest/globals';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@/features/auth/store/authStore', () => ({
  useAuthHydration: () => ({
    isHydrated: true,
    isAuthenticated: true,
    token: 'test-jwt-token',
  }),
}));

jest.mock('@/features/profile/api/profile', () => ({
  getProfile: jest.fn(() => Promise.resolve({
    success: true,
    data: {
      id: 'user-123',
      firstName: 'John',
      lastName: 'Doe',
      phoneNumber: '555-1234',
      addresses: [],
    },
  })),
}));

describe('ProfilePage Component', () => {
  it('should render without crashing', () => {
    render(<ProfilePage />);
    expect(screen.getByText(/My Profile/i)).toBeInTheDocument();
  });
});
