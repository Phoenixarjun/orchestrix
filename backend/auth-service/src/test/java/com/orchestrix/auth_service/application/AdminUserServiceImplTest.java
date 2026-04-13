package com.orchestrix.auth_service.application;

import com.orchestrix.auth_service.infrastructure.repository.UserEntity;
import com.orchestrix.auth_service.infrastructure.repository.UserRepository;
import com.orchestrix.auth_service.infrastructure.web.dto.AdminUserResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.PaginatedResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdminUserServiceImplTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private AdminUserServiceImpl adminUserService;

    private UserEntity sampleUser;
    private Pageable pageable;

    @BeforeEach
    void setUp() {
        pageable = PageRequest.of(0, 20);
        sampleUser = new UserEntity();
        sampleUser.setId(UUID.randomUUID());
        sampleUser.setEmail("admin@test.com");
        sampleUser.setRole("ROLE_CUSTOMER");
        sampleUser.setIsActive(true);
        sampleUser.setCreatedAt(LocalDateTime.now());
    }

    @Test
    void getUsers_withRoleAndSearch_shouldReturnPaginatedResults() {
        Page<UserEntity> userPage = new PageImpl<>(List.of(sampleUser), pageable, 1);
        when(userRepository.findByRoleAndEmailContainingIgnoreCase(eq("ROLE_CUSTOMER"), eq("admin"), any(Pageable.class)))
                .thenReturn(userPage);

        PaginatedResponse<AdminUserResponse> result = adminUserService.getUsers("ROLE_CUSTOMER", "admin", 0, 20);

        assertNotNull(result);
        assertEquals(1, result.content().size());
        assertEquals("admin@test.com", result.content().get(0).email());
        verify(userRepository).findByRoleAndEmailContainingIgnoreCase(eq("ROLE_CUSTOMER"), eq("admin"), any(Pageable.class));
    }

    @Test
    void getUsers_withRoleNoSearch_shouldReturnPaginatedResults() {
        Page<UserEntity> userPage = new PageImpl<>(List.of(sampleUser), pageable, 1);
        when(userRepository.findByRole(eq("ROLE_CUSTOMER"), any(Pageable.class)))
                .thenReturn(userPage);

        PaginatedResponse<AdminUserResponse> result = adminUserService.getUsers("ROLE_CUSTOMER", null, 0, 20);

        assertNotNull(result);
        assertEquals(1, result.content().size());
        verify(userRepository).findByRole(eq("ROLE_CUSTOMER"), any(Pageable.class));
    }

    @Test
    void getUsers_withEmptySearch_shouldReturnPaginatedResults() {
        Page<UserEntity> userPage = new PageImpl<>(List.of(sampleUser), pageable, 1);
        when(userRepository.findByRole(eq("ROLE_CUSTOMER"), any(Pageable.class)))
                .thenReturn(userPage);

        PaginatedResponse<AdminUserResponse> result = adminUserService.getUsers("ROLE_CUSTOMER", "  ", 0, 20);

        assertNotNull(result);
        assertEquals(1, result.content().size());
        verify(userRepository).findByRole(eq("ROLE_CUSTOMER"), any(Pageable.class));
    }

    @Test
    void updateUserRole_withValidUser_shouldUpdateRole() {
        UUID userId = sampleUser.getId();
        when(userRepository.findById(userId)).thenReturn(Optional.of(sampleUser));
        when(userRepository.save(any(UserEntity.class))).thenReturn(sampleUser);

        adminUserService.updateUserRole(userId, "ROLE_ADMIN");

        assertEquals("ROLE_ADMIN", sampleUser.getRole());
        verify(userRepository).save(sampleUser);
    }

    @Test
    void updateUserRole_withNonExistentUser_shouldThrowException() {
        UUID userId = UUID.randomUUID();
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () ->
                adminUserService.updateUserRole(userId, "ROLE_ADMIN"));

        verify(userRepository, never()).save(any(UserEntity.class));
    }

    @Test
    void updateUserStatus_withValidUser_shouldUpdateStatus() {
        UUID userId = sampleUser.getId();
        when(userRepository.findById(userId)).thenReturn(Optional.of(sampleUser));
        when(userRepository.save(any(UserEntity.class))).thenReturn(sampleUser);

        adminUserService.updateUserStatus(userId, false);

        assertEquals(false, sampleUser.getIsActive());
        verify(userRepository).save(sampleUser);
    }

    @Test
    void updateUserStatus_withNonExistentUser_shouldThrowException() {
        UUID userId = UUID.randomUUID();
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () ->
                adminUserService.updateUserStatus(userId, false));

        verify(userRepository, never()).save(any(UserEntity.class));
    }
}
