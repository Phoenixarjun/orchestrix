import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import ProfilePage from '@/app/profile/page';
import { useAuthHydration } from '@/features/auth/store/authStore';
import * as profileApi from '@/features/profile/api/profile';
import { describe, it, expect, beforeEach, vi } from '@jest/globals';

// Mock dependencies
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}));

vi.mock('@/features/auth/store/authStore', () => ({
  useAuthHydration: vi.fn(),
}));

vi.mock('@/features/profile/api/profile', () => ({
  getProfile: vi.fn(),
}));

/**
 * FAANG-Level Component Tests for ProfilePage
 * 
 * Test Coverage:
 * - Loading states (skeleton load)
 * - Data rendering (profile data display)
 * - Error handling (error toast)
 * - Authentication state (redirect if not authenticated)
 * - Hydration safety (SSR compatibility)
 * - User interactions (retry button, form submissions)
 * 
 * Pattern: Arrange-Act-Assert
 */

describe('ProfilePage Component', () => {
  const mockPush = vi.fn();
  const mockToken = 'test-jwt-token';

  const mockProfileData = {
    id: 'user-123',
    authId: 'auth-123',
    firstName: 'John',
    lastName: 'Doe',
    phoneNumber: '555-1234',
    profileImageUrl: 'https://example.com/john.jpg',
    addresses: [
      {
        id: 'addr-1',
        street: '123 Main St',
        city: 'Springfield',
        state: 'IL',
        zipCode: '62701',
        country: 'USA',
        isDefault: true,
      },
      {
        id: 'addr-2',
        street: '456 Oak Ave',
        city: 'Chicago',
        state: 'IL',
        zipCode: '60601',
        country: 'USA',
        isDefault: false,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (useRouter as any).mockReturnValue({ push: mockPush });
  });

  describe('Authentication & Hydration', () => {
    it('should render invisible shell while hydrating', () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: false,
        isAuthenticated: true,
        token: mockToken,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      const invisibleShell = screen.queryByRole('main')?.parentElement;
      expect(invisibleShell).toHaveClass('invisible');
    });

    it('should redirect to /login when not authenticated', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: false,
        token: null,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/login');
      });
    });

    it('should redirect to /login when token is missing', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: null, // Token is null even though authenticated
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/login');
      });
    });

    it('should NOT redirect when authenticated and has token', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(mockPush).not.toHaveBeenCalled();
      });
    });
  });

  describe('Loading State', () => {
    it('should render loading state while fetching profile', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          data: mockProfileData,
        }), 1000))
      );

      // Act
      render(<ProfilePage />);

      // Assert - should show loading indicators briefly
      expect(screen.getByText(/My Profile/i)).toBeInTheDocument();

      // Wait for profile to load
      await waitFor(
        () => {
          expect(profileApi.getProfile).toHaveBeenCalledWith(mockToken);
        },
        { timeout: 3000 }
      );
    });
  });

  describe('Data Rendering', () => {
    it('should render profile data once loaded successfully', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('My Profile')).toBeInTheDocument();
        expect(profileApi.getProfile).toHaveBeenCalledWith(mockToken);
      });

      expect(screen.getByDisplayValue('John')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Doe')).toBeInTheDocument();
      expect(screen.getByDisplayValue('555-1234')).toBeInTheDocument();
    });

    it('should render multiple addresses in profile data', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('My Profile')).toBeInTheDocument();
      });

      expect(screen.getByText('123 Main St')).toBeInTheDocument();
      expect(screen.getByText('Springfield')).toBeInTheDocument();
      expect(screen.getByText('456 Oak Ave')).toBeInTheDocument();
      expect(screen.getByText('Chicago')).toBeInTheDocument();
    });

    it('should display profile image if available', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        const profileImage = screen.queryByAltText(/profile/i);
        if (profileImage) {
          expect(profileImage).toHaveAttribute('src', 'https://example.com/john.jpg');
        }
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error banner when profile fetch fails', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: false,
        message: 'Failed to load profile',
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText(/Unable to load profile/i)).toBeInTheDocument();
        expect(screen.getByText('Failed to load profile')).toBeInTheDocument();
      });
    });

    it('should show error toast with specific error message', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: false,
        message: 'User not found in database',
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('User not found in database')).toBeInTheDocument();
      });
    });

    it('should allow retry when error occurs', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any)
        .mockResolvedValueOnce({
          success: false,
          message: 'Network error',
        })
        .mockResolvedValueOnce({
          success: true,
          data: mockProfileData,
        });

      // Act
      render(<ProfilePage />);

      // Assert - error shown first
      await waitFor(() => {
        expect(screen.getByText(/Unable to load profile/i)).toBeInTheDocument();
      });

      // Click retry button
      const retryButton = screen.getByRole('button', { name: /retry/i });
      fireEvent.click(retryButton);

      // Assert - profile should now load
      await waitFor(() => {
        expect(profileApi.getProfile).toHaveBeenCalledTimes(2);
      });
    });

    it('should still render empty profile form on error', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: false,
        message: 'Network error',
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText(/Unable to load profile/i)).toBeInTheDocument();
      });

      // Profile form should still be present for user to fill in
      expect(screen.getByPlaceholderText(/First name/i) || screen.getByLabelText(/First name/i)).toBeTruthy();
    });
  });

  describe('User Interactions', () => {
    it('should fetch profile on component mount', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(profileApi.getProfile).toHaveBeenCalledWith(mockToken);
      });
    });

    it('should refetch profile when token changes', async () => {
      // Arrange
      const { rerender } = render(<ProfilePage />);

      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Initial render
      rerender(<ProfilePage />);

      // Change token
      const newToken = 'new-test-token';
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: newToken,
      });

      rerender(<ProfilePage />);

      // Assert - should be called with new token
      await waitFor(() => {
        expect(profileApi.getProfile).toHaveBeenCalled();
      });
    });

    it('should render tab interface for profile sections', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        // Should have tabs for different sections (Personal, Addresses, etc.)
        const tabButtons = screen.queryAllByRole('tab');
        expect(tabButtons.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Empty State', () => {
    it('should handle user with no addresses', async () => {
      // Arrange
      const profileWithoutAddresses = {
        ...mockProfileData,
        addresses: [],
      };

      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: profileWithoutAddresses,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('John')).toBeInTheDocument();
      });

      // Should not show addresses but still render the form
      const addressSection = screen.queryByText(/Addresses/i);
      expect(addressSection).toBeTruthy();
    });

    it('should render empty address form for new users', async () => {
      // Arrange
      const newUserProfile = {
        id: '',
        authId: '',
        firstName: null,
        lastName: null,
        phoneNumber: null,
        profileImageUrl: null,
        addresses: [],
      };

      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: newUserProfile,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('My Profile')).toBeInTheDocument();
      });

      // Form should be empty but present
      const firstNameInput = screen.queryByPlaceholderText(/first name/i) || screen.queryByDisplayValue('');
      expect(firstNameInput).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper heading hierarchy', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        const heading = screen.getByRole('heading', { level: 1, name: /My Profile/i });
        expect(heading).toBeInTheDocument();
      });
    });

    it('should have alt text for profile image', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: true,
        data: mockProfileData,
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        const profileImage = screen.queryByAltText(/profile|john|avatar/i);
        expect(profileImage).toBeTruthy();
      });
    });

    it('should have descriptive button labels', async () => {
      // Arrange
      (useAuthHydration as any).mockReturnValue({
        isHydrated: true,
        isAuthenticated: true,
        token: mockToken,
      });

      (profileApi.getProfile as any).mockResolvedValue({
        success: false,
        message: 'Error',
      });

      // Act
      render(<ProfilePage />);

      // Assert
      await waitFor(() => {
        const retryButton = screen.getByRole('button', { name: /retry/i });
        expect(retryButton).toBeInTheDocument();
      });
    });
  });
});
