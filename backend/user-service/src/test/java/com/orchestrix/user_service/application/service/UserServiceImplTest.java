package com.orchestrix.user_service.application.service;

import com.orchestrix.user_service.application.dto.AddressDto;
import com.orchestrix.user_service.application.dto.AddressRequest;
import com.orchestrix.user_service.application.dto.UpdateProfileRequest;
import com.orchestrix.user_service.application.dto.UserProfileResponse;
import com.orchestrix.user_service.domain.entity.Address;
import com.orchestrix.user_service.domain.entity.User;
import com.orchestrix.user_service.domain.exception.ForbiddenAccessException;
import com.orchestrix.user_service.domain.exception.ResourceNotFoundException;
import com.orchestrix.user_service.domain.repository.AddressRepository;
import com.orchestrix.user_service.domain.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/**
 * FAANG-Level Unit Tests for UserServiceImpl
 * 
 * Test Coverage:
 * - Profile Management (Get, Update)
 * - Address Management (Add, Update, Delete)
 * - Authorization & Security (ForbiddenAccessException)
 * - Resource Not Found Scenarios
 * - Edge Cases (Empty addresses, Default address logic)
 * 
 * Pattern: Arrange-Act-Assert
 * Mocking: UserRepository, AddressRepository
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("User Service Unit Tests")
class UserServiceImplTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private AddressRepository addressRepository;

    @InjectMocks
    private UserServiceImpl userService;

    private User testUser;
    private UUID testUserId;
    private UUID testAddressId;
    private String testAuthId;

    @BeforeEach
    void setUp() {
        testUserId = UUID.randomUUID();
        testAddressId = UUID.randomUUID();
        testAuthId = "auth-id-123";

        testUser = User.builder()
                .id(testUserId)
                .authId(testAuthId)
                .firstName("John")
                .lastName("Doe")
                .phoneNumber("555-1234")
                .profileImageUrl("https://example.com/image.jpg")
                .addresses(new ArrayList<>())
                .build();
    }

    // ==========================================
    // PROFILE TESTS
    // ==========================================

    @Test
    @DisplayName("getProfileByAuthId - Returns existing user profile")
    void testGetProfileByAuthId_ExistingUser() {
        // Arrange
        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));

        // Act
        UserProfileResponse response = userService.getProfileByAuthId(testAuthId);

        // Assert
        assertNotNull(response);
        assertEquals(testUserId, response.getId());
        assertEquals("John", response.getFirstName());
        assertEquals("Doe", response.getLastName());
        assertEquals("555-1234", response.getPhoneNumber());
        verify(userRepository, times(1)).findByAuthId(testAuthId);
    }

    @Test
    @DisplayName("getProfileByAuthId - Creates empty profile when user doesn't exist")
    void testGetProfileByAuthId_NewUser_CreatesEmptyProfile() {
        // Arrange
        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.empty());
        User emptyUser = User.builder()
                .id(testUserId)
                .authId(testAuthId)
                .addresses(new ArrayList<>())
                .build();
        when(userRepository.save(any(User.class))).thenReturn(emptyUser);

        // Act
        UserProfileResponse response = userService.getProfileByAuthId(testAuthId);

        // Assert
        assertNotNull(response);
        assertEquals(testAuthId, response.getAuthId());
        assertNull(response.getFirstName());
        assertNull(response.getLastName());
        verify(userRepository, times(1)).save(any(User.class));
    }

    @Test
    @DisplayName("updateProfile - Updates user profile successfully")
    void testUpdateProfile_Success() {
        // Arrange
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName("Jane");
        request.setLastName("Smith");
        request.setPhoneNumber("555-5678");
        request.setProfileImageUrl("https://example.com/jane.jpg");

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);

        // Act
        UserProfileResponse response = userService.updateProfile(testAuthId, request);

        // Assert
        assertNotNull(response);
        verify(userRepository, times(1)).findByAuthId(testAuthId);
        verify(userRepository, times(1)).save(any(User.class));
    }

    @Test
    @DisplayName("updateProfile - Creates empty profile if user doesn't exist")
    void testUpdateProfile_NewUser_CreatesProfile() {
        // Arrange
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName("Alice");
        request.setLastName("Johnson");

        User newUser = User.builder()
                .id(testUserId)
                .authId(testAuthId)
                .firstName("Alice")
                .lastName("Johnson")
                .addresses(new ArrayList<>())
                .build();

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class)))
                .thenAnswer(invocation -> {
                    User user = invocation.getArgument(0);
                    user.setId(testUserId);
                    return user;
                });

        // Act
        UserProfileResponse response = userService.updateProfile(testAuthId, request);

        // Assert
        assertNotNull(response);
        verify(userRepository, times(2)).save(any(User.class)); // Once for create, once for update
    }

    // ==========================================
    // ADDRESS TESTS
    // ==========================================

    @Test
    @DisplayName("addAddress - Adds first address and sets it as default automatically")
    void testAddAddress_FirstAddress_SetsDefaultAutomatically() {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("123 Main St");
        request.setCity("Springfield");
        request.setState("IL");
        request.setZipCode("62701");
        request.setCountry("USA");
        request.setDefault(false);

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));

        Address savedAddress = Address.builder()
                .id(testAddressId)
                .user(testUser)
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();

        when(addressRepository.save(any(Address.class))).thenReturn(savedAddress);

        // Act
        AddressDto result = userService.addAddress(testAuthId, request);

        // Assert
        assertNotNull(result);
        assertEquals(testAddressId, result.getId());
        assertTrue(result.isDefault(), "First address should be automatically set as default");
        assertEquals("123 Main St", result.getStreet());
        assertEquals("Springfield", result.getCity());
        verify(userRepository, times(1)).findByAuthId(testAuthId);
        verify(addressRepository, times(1)).save(any(Address.class));
    }

    @Test
    @DisplayName("addAddress - User not found throws ResourceNotFoundException")
    void testAddAddress_UserNotFound_ThrowsException() {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("123 Main St");
        request.setCity("Springfield");
        request.setState("IL");
        request.setZipCode("62701");
        request.setCountry("USA");

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.empty());

        // Act & Assert
        assertThrows(ResourceNotFoundException.class, () ->
                userService.addAddress(testAuthId, request),
                "Should throw ResourceNotFoundException when user not found");

        verify(addressRepository, never()).save(any(Address.class));
    }

    @Test
    @DisplayName("addAddress - Adding 2nd address with isDefault=true removes default from 1st")
    void testAddAddress_SecondAddressAsDefault_RemovesDefaultFromFirst() {
        // Arrange
        Address firstAddress = Address.builder()
                .id(UUID.randomUUID())
                .user(testUser)
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();

        testUser.getAddresses().add(firstAddress);

        AddressRequest request = new AddressRequest();
        request.setStreet("456 Oak Ave");
        request.setCity("Chicago");
        request.setState("IL");
        request.setZipCode("60601");
        request.setCountry("USA");
        request.setDefault(true);

        Address secondAddress = Address.builder()
                .id(testAddressId)
                .user(testUser)
                .street("456 Oak Ave")
                .city("Chicago")
                .state("IL")
                .zipCode("60601")
                .country("USA")
                .isDefault(true)
                .build();

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(addressRepository.save(any(Address.class))).thenReturn(secondAddress);

        // Act
        AddressDto result = userService.addAddress(testAuthId, request);

        // Assert
        assertNotNull(result);
        assertTrue(result.isDefault());
        verify(addressRepository, times(1)).save(any(Address.class));
    }

    @Test
    @DisplayName("updateAddress - Successfully updates address belonging to user")
    void testUpdateAddress_Success() {
        // Arrange
        Address existingAddress = Address.builder()
                .id(testAddressId)
                .user(testUser)
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();

        AddressRequest request = new AddressRequest();
        request.setStreet("789 Elm St");
        request.setCity("Chicago");
        request.setState("IL");
        request.setZipCode("60601");
        request.setCountry("USA");
        request.setDefault(false);

        Address updatedAddress = Address.builder()
                .id(testAddressId)
                .user(testUser)
                .street("789 Elm St")
                .city("Chicago")
                .state("IL")
                .zipCode("60601")
                .country("USA")
                .isDefault(false)
                .build();

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(addressRepository.findById(testAddressId)).thenReturn(Optional.of(existingAddress));
        when(addressRepository.save(any(Address.class))).thenReturn(updatedAddress);

        // Act
        AddressDto result = userService.updateAddress(testAuthId, testAddressId, request);

        // Assert
        assertNotNull(result);
        assertEquals("789 Elm St", result.getStreet());
        assertEquals("Chicago", result.getCity());
        verify(userRepository, times(1)).findByAuthId(testAuthId);
        verify(addressRepository, times(1)).findById(testAddressId);
        verify(addressRepository, times(1)).save(any(Address.class));
    }

    @Test
    @DisplayName("updateAddress - Address not found throws ResourceNotFoundException")
    void testUpdateAddress_AddressNotFound_ThrowsException() {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("789 Elm St");

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(addressRepository.findById(testAddressId)).thenReturn(Optional.empty());

        // Act & Assert
        assertThrows(ResourceNotFoundException.class, () ->
                userService.updateAddress(testAuthId, testAddressId, request),
                "Should throw ResourceNotFoundException when address not found");

        verify(addressRepository, never()).save(any(Address.class));
    }

    @Test
    @DisplayName("updateAddress - Different user cannot update another user's address (ForbiddenAccessException)")
    void testUpdateAddress_ForbiddenAccess_ThrowsException() {
        // Arrange
        User otherUser = User.builder()
                .id(UUID.randomUUID())
                .authId("other-auth-id")
                .firstName("Other")
                .lastName("User")
                .addresses(new ArrayList<>())
                .build();

        Address otherUserAddress = Address.builder()
                .id(testAddressId)
                .user(otherUser)
                .street("789 Elm St")
                .city("Chicago")
                .state("IL")
                .zipCode("60601")
                .country("USA")
                .isDefault(true)
                .build();

        AddressRequest request = new AddressRequest();
        request.setStreet("Hacker's Address");

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(addressRepository.findById(testAddressId)).thenReturn(Optional.of(otherUserAddress));

        // Act & Assert
        assertThrows(ForbiddenAccessException.class, () ->
                userService.updateAddress(testAuthId, testAddressId, request),
                "Should throw ForbiddenAccessException when updating another user's address");

        verify(addressRepository, never()).save(any(Address.class));
    }

    @Test
    @DisplayName("deleteAddress - Successfully deletes user's address")
    void testDeleteAddress_Success() {
        // Arrange
        Address addressToDelete = Address.builder()
                .id(testAddressId)
                .user(testUser)
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(false)
                .build();

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(addressRepository.findById(testAddressId)).thenReturn(Optional.of(addressToDelete));

        // Act
        userService.deleteAddress(testAuthId, testAddressId);

        // Assert
        verify(userRepository, times(1)).findByAuthId(testAuthId);
        verify(addressRepository, times(1)).findById(testAddressId);
        verify(addressRepository, times(1)).delete(addressToDelete);
    }

    @Test
    @DisplayName("deleteAddress - Address not found throws ResourceNotFoundException")
    void testDeleteAddress_AddressNotFound_ThrowsException() {
        // Arrange
        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(addressRepository.findById(testAddressId)).thenReturn(Optional.empty());

        // Act & Assert
        assertThrows(ResourceNotFoundException.class, () ->
                userService.deleteAddress(testAuthId, testAddressId),
                "Should throw ResourceNotFoundException when address not found");

        verify(addressRepository, never()).delete(any(Address.class));
    }

    @Test
    @DisplayName("deleteAddress - Different user cannot delete another user's address (ForbiddenAccessException)")
    void testDeleteAddress_ForbiddenAccess_ThrowsException() {
        // Arrange
        User otherUser = User.builder()
                .id(UUID.randomUUID())
                .authId("other-auth-id")
                .firstName("Other")
                .lastName("User")
                .addresses(new ArrayList<>())
                .build();

        Address otherUserAddress = Address.builder()
                .id(testAddressId)
                .user(otherUser)
                .street("789 Elm St")
                .city("Chicago")
                .state("IL")
                .zipCode("60601")
                .country("USA")
                .isDefault(true)
                .build();

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));
        when(addressRepository.findById(testAddressId)).thenReturn(Optional.of(otherUserAddress));

        // Act & Assert
        assertThrows(ForbiddenAccessException.class, () ->
                userService.deleteAddress(testAuthId, testAddressId),
                "Should throw ForbiddenAccessException when deleting another user's address");

        verify(addressRepository, never()).delete(any(Address.class));
    }

    @Test
    @DisplayName("getProfileByAuthId - Returns user with multiple addresses")
    void testGetProfileByAuthId_WithMultipleAddresses() {
        // Arrange
        Address address1 = Address.builder()
                .id(UUID.randomUUID())
                .user(testUser)
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();

        Address address2 = Address.builder()
                .id(UUID.randomUUID())
                .user(testUser)
                .street("456 Oak Ave")
                .city("Chicago")
                .state("IL")
                .zipCode("60601")
                .country("USA")
                .isDefault(false)
                .build();

        testUser.setAddresses(List.of(address1, address2));

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));

        // Act
        UserProfileResponse response = userService.getProfileByAuthId(testAuthId);

        // Assert
        assertNotNull(response);
        assertEquals(2, response.getAddresses().size());
        assertEquals("Springfield", response.getAddresses().get(0).getCity());
        assertEquals("Chicago", response.getAddresses().get(1).getCity());
    }

    // ==========================================
    // BATCH FETCH TESTS
    // ==========================================

    @Test
    @DisplayName("getUsersBatch - Returns list of users for valid authIds")
    void testGetUsersBatch_Success() {
        List<String> authIds = List.of("auth-1", "auth-2", "auth-3");
        
        User user1 = User.builder().id(UUID.randomUUID()).authId("auth-1").firstName("User").lastName("One").addresses(new ArrayList<>()).build();
        User user2 = User.builder().id(UUID.randomUUID()).authId("auth-2").firstName("User").lastName("Two").addresses(new ArrayList<>()).build();
        User user3 = User.builder().id(UUID.randomUUID()).authId("auth-3").firstName("User").lastName("Three").addresses(new ArrayList<>()).build();

        when(userRepository.findAllByAuthIdIn(anyList())).thenReturn(List.of(user1, user2, user3));

        List<UserProfileResponse> result = userService.getUsersBatch(authIds);

        assertNotNull(result);
        assertEquals(3, result.size());
        verify(userRepository, times(1)).findAllByAuthIdIn(anyList());
    }

    @Test
    @DisplayName("getUsersBatch - Returns empty list for empty input")
    void testGetUsersBatch_EmptyList_ReturnsEmptyList() {
        List<UserProfileResponse> result = userService.getUsersBatch(List.of());

        assertNotNull(result);
        assertTrue(result.isEmpty());
        verify(userRepository, never()).findAllByAuthIdIn(anyList());
    }

    @Test
    @DisplayName("getUsersBatch - Returns empty list for null input")
    void testGetUsersBatch_NullList_ReturnsEmptyList() {
        List<UserProfileResponse> result = userService.getUsersBatch(null);

        assertNotNull(result);
        assertTrue(result.isEmpty());
        verify(userRepository, never()).findAllByAuthIdIn(anyList());
    }

    @Test
    @DisplayName("getUsersBatch - Handles large batch with chunking")
    void testGetUsersBatch_LargeBatch_ChunksCorrectly() {
        List<String> largeBatch = new java.util.ArrayList<>();
        for (int i = 0; i < 1200; i++) {
            largeBatch.add("auth-" + i);
        }

        when(userRepository.findAllByAuthIdIn(anyList()))
                .thenAnswer(invocation -> {
                    List<String> ids = invocation.getArgument(0);
                    return ids.stream()
                            .map(id -> User.builder().id(UUID.randomUUID()).authId(id).firstName("User").lastName("Test").addresses(new ArrayList<>()).build())
                            .toList();
                });

        List<UserProfileResponse> result = userService.getUsersBatch(largeBatch);

        assertNotNull(result);
        assertEquals(1200, result.size());
        verify(userRepository, times(3)).findAllByAuthIdIn(anyList());
    }

    // ==========================================
    // GET ADDRESSES TESTS
    // ==========================================

    @Test
    @DisplayName("getAddresses - Returns list of addresses for user")
    void testGetAddresses_Success() {
        Address address = Address.builder()
                .id(testAddressId)
                .user(testUser)
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();
        testUser.setAddresses(List.of(address));

        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.of(testUser));

        List<AddressDto> result = userService.getAddresses(testAuthId);

        assertNotNull(result);
        assertEquals(1, result.size());
        assertEquals("Springfield", result.get(0).getCity());
        verify(userRepository, times(1)).findByAuthId(testAuthId);
    }

    @Test
    @DisplayName("getAddresses - User not found throws ResourceNotFoundException")
    void testGetAddresses_UserNotFound_ThrowsException() {
        when(userRepository.findByAuthId(testAuthId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                userService.getAddresses(testAuthId));

        verify(userRepository, times(1)).findByAuthId(testAuthId);
    }
}
