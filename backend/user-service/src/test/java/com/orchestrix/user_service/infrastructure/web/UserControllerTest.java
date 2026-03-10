package com.orchestrix.user_service.infrastructure.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orchestrix.user_service.application.dto.AddressDto;
import com.orchestrix.user_service.application.dto.AddressRequest;
import com.orchestrix.user_service.application.dto.UpdateProfileRequest;
import com.orchestrix.user_service.application.dto.UserProfileResponse;
import com.orchestrix.user_service.application.service.UserService;
import com.orchestrix.user_service.domain.exception.ForbiddenAccessException;
import com.orchestrix.user_service.domain.exception.ResourceNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * FAANG-Level WebMvc Slice Tests for UserController
 *
 * Test Coverage:
 * - X-User-Id header validation (required)
 * - Request/Response DTO validation (400 Bad Request)
 * - HTTP Status Codes (200, 201, 204, 400, 403, 404)
 * - JSON serialization/deserialization
 * - Authorization & Forbidden access handling
 *
 * Pattern: Arrange-Act-Assert
 * Mocking: UserService
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("User Controller WebMvc Tests")
class UserControllerTest {

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;

    @Mock
    private UserService userService;

    private String testAuthId;
    private UUID testAddressId;
    private UserProfileResponse mockProfileResponse;
    private AddressDto mockAddressDto;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        mockMvc = MockMvcBuilders.standaloneSetup(new UserController(userService)).build();

        testAuthId = "auth-id-123";
        testAddressId = UUID.randomUUID();

        // Mock profile response
        mockProfileResponse = UserProfileResponse.builder()
                .id(UUID.randomUUID())
                .authId(testAuthId)
                .firstName("John")
                .lastName("Doe")
                .phoneNumber("555-1234")
                .profileImageUrl("https://example.com/image.jpg")
                .addresses(new ArrayList<>())
                .build();

        // Mock address response — isDefault=true because the service sets first address
        // as default automatically; test assertions must match this value
        mockAddressDto = AddressDto.builder()
                .id(testAddressId)
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();
    }

    // ==========================================
    // PROFILE ENDPOINTS
    // ==========================================

    @Test
    @DisplayName("GET /api/users/profile - Returns 200 with X-User-Id header")
    void testGetProfile_WithValidHeader_Returns200() throws Exception {
        // Arrange
        when(userService.getProfileByAuthId(testAuthId)).thenReturn(mockProfileResponse);

        // Act & Assert
        mockMvc.perform(get("/api/users/profile")
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.firstName").value("John"))
                .andExpect(jsonPath("$.lastName").value("Doe"))
                .andExpect(jsonPath("$.phoneNumber").value("555-1234"))
                .andExpect(jsonPath("$.addresses").isArray());

        verify(userService, times(1)).getProfileByAuthId(testAuthId);
    }

    @Test
    @DisplayName("GET /api/users/profile - Missing X-User-Id header returns 400")
    void testGetProfile_MissingHeader_Returns400() throws Exception {
        // Act & Assert
        mockMvc.perform(get("/api/users/profile")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest());

        verify(userService, never()).getProfileByAuthId(anyString());
    }

    @Test
    @DisplayName("PUT /api/users/profile - Updates profile with valid request body")
    void testUpdateProfile_WithValidRequest_Returns200() throws Exception {
        // Arrange
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName("Jane");
        request.setLastName("Smith");
        request.setPhoneNumber("555-5678");
        request.setProfileImageUrl("https://example.com/jane.jpg");

        UserProfileResponse updatedResponse = UserProfileResponse.builder()
                .id(mockProfileResponse.getId())
                .authId(testAuthId)
                .firstName("Jane")
                .lastName("Smith")
                .phoneNumber("555-5678")
                .profileImageUrl("https://example.com/jane.jpg")
                .addresses(mockProfileResponse.getAddresses())
                .build();

        when(userService.updateProfile(testAuthId, request)).thenReturn(updatedResponse);

        // Act & Assert
        mockMvc.perform(put("/api/users/profile")
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Jane"))
                .andExpect(jsonPath("$.lastName").value("Smith"));

        verify(userService, times(1)).updateProfile(testAuthId, request);
    }

    @Test
    @DisplayName("PUT /api/users/profile - Invalid request body returns 400")
    void testUpdateProfile_InvalidRequest_Returns400() throws Exception {
        // Arrange: Invalid request with missing required fields
        String invalidJson = "{}";

        // Act & Assert
        mockMvc.perform(put("/api/users/profile")
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidJson))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("PUT /api/users/profile - Missing X-User-Id header returns 400")
    void testUpdateProfile_MissingHeader_Returns400() throws Exception {
        // Arrange
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName("Jane");

        // Act & Assert
        mockMvc.perform(put("/api/users/profile")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());

        verify(userService, never()).updateProfile(anyString(), any(UpdateProfileRequest.class));
    }

    // ==========================================
    // ADDRESS ENDPOINTS
    // ==========================================

    @Test
    @DisplayName("POST /api/users/addresses - Creates address and returns 201")
    void testAddAddress_ValidRequest_Returns201() throws Exception {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("123 Main St");
        request.setCity("Springfield");
        request.setState("IL");
        request.setZipCode("62701");
        request.setCountry("USA");
        request.setDefault(false);

        // Service returns mockAddressDto which has isDefault=true
        // because the service automatically promotes the first address to default
        when(userService.addAddress(testAuthId, request)).thenReturn(mockAddressDto);

        // Act & Assert — assert isDefault=true to match what the service actually returns
        mockMvc.perform(post("/api/users/addresses")
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.street").value("123 Main St"))
                .andExpect(jsonPath("$.city").value("Springfield"))
                .andExpect(jsonPath("$.isDefault").value(true));

        verify(userService, times(1)).addAddress(testAuthId, request);
    }

    @Test
    @DisplayName("POST /api/users/addresses - Missing required fields returns 400")
    void testAddAddress_MissingRequiredFields_Returns400() throws Exception {
        // Arrange: Missing required field 'street'
        AddressRequest request = new AddressRequest();
        request.setCity("Springfield");
        request.setState("IL");
        request.setZipCode("62701");
        request.setCountry("USA");

        // Act & Assert
        mockMvc.perform(post("/api/users/addresses")
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());

        verify(userService, never()).addAddress(anyString(), any(AddressRequest.class));
    }

    @Test
    @DisplayName("POST /api/users/addresses - Missing X-User-Id header returns 400")
    void testAddAddress_MissingHeader_Returns400() throws Exception {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("123 Main St");
        request.setCity("Springfield");
        request.setState("IL");
        request.setZipCode("62701");
        request.setCountry("USA");

        // Act & Assert
        mockMvc.perform(post("/api/users/addresses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());

        verify(userService, never()).addAddress(anyString(), any(AddressRequest.class));
    }

    @Test
    @DisplayName("POST /api/users/addresses - ResourceNotFoundException returns 404")
    void testAddAddress_UserNotFound_Returns404() throws Exception {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("123 Main St");
        request.setCity("Springfield");
        request.setState("IL");
        request.setZipCode("62701");
        request.setCountry("USA");

        when(userService.addAddress(testAuthId, request))
                .thenThrow(new ResourceNotFoundException("User not found"));

        // Act & Assert
        mockMvc.perform(post("/api/users/addresses")
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound());

        verify(userService, times(1)).addAddress(testAuthId, request);
    }

    @Test
    @DisplayName("PUT /api/users/addresses/{addressId} - Updates address and returns 200")
    void testUpdateAddress_ValidRequest_Returns200() throws Exception {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("456 Oak Ave");
        request.setCity("Chicago");
        request.setState("IL");
        request.setZipCode("60601");
        request.setCountry("USA");
        request.setDefault(true);

        when(userService.updateAddress(testAuthId, testAddressId, request))
                .thenReturn(mockAddressDto);

        // Act & Assert
        mockMvc.perform(put("/api/users/addresses/{addressId}", testAddressId)
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.street").value("123 Main St"));

        verify(userService, times(1)).updateAddress(testAuthId, testAddressId, request);
    }

    @Test
    @DisplayName("PUT /api/users/addresses/{addressId} - ForbiddenAccessException returns 403")
    void testUpdateAddress_ForbiddenAccess_Returns403() throws Exception {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("456 Oak Ave");
        request.setCity("Chicago");
        request.setState("IL");
        request.setZipCode("60601");
        request.setCountry("USA");

        when(userService.updateAddress(testAuthId, testAddressId, request))
                .thenThrow(new ForbiddenAccessException("Unauthorized access to address"));

        // Act & Assert
        mockMvc.perform(put("/api/users/addresses/{addressId}", testAddressId)
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());

        verify(userService, times(1)).updateAddress(testAuthId, testAddressId, request);
    }

    @Test
    @DisplayName("PUT /api/users/addresses/{addressId} - ResourceNotFoundException returns 404")
    void testUpdateAddress_AddressNotFound_Returns404() throws Exception {
        // Arrange
        AddressRequest request = new AddressRequest();
        request.setStreet("456 Oak Ave");
        request.setCity("Chicago");
        request.setState("IL");
        request.setZipCode("60601");
        request.setCountry("USA");

        when(userService.updateAddress(testAuthId, testAddressId, request))
                .thenThrow(new ResourceNotFoundException("Address not found"));

        // Act & Assert
        mockMvc.perform(put("/api/users/addresses/{addressId}", testAddressId)
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound());

        verify(userService, times(1)).updateAddress(testAuthId, testAddressId, request);
    }

    @Test
    @DisplayName("DELETE /api/users/addresses/{addressId} - Deletes address and returns 204")
    void testDeleteAddress_ValidRequest_Returns204() throws Exception {
        // Arrange
        doNothing().when(userService).deleteAddress(testAuthId, testAddressId);

        // Act & Assert
        mockMvc.perform(delete("/api/users/addresses/{addressId}", testAddressId)
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isNoContent());

        verify(userService, times(1)).deleteAddress(testAuthId, testAddressId);
    }

    @Test
    @DisplayName("DELETE /api/users/addresses/{addressId} - ForbiddenAccessException returns 403")
    void testDeleteAddress_ForbiddenAccess_Returns403() throws Exception {
        // Arrange
        doThrow(new ForbiddenAccessException("Unauthorized access to address"))
                .when(userService)
                .deleteAddress(testAuthId, testAddressId);

        // Act & Assert
        mockMvc.perform(delete("/api/users/addresses/{addressId}", testAddressId)
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());

        verify(userService, times(1)).deleteAddress(testAuthId, testAddressId);
    }

    @Test
    @DisplayName("DELETE /api/users/addresses/{addressId} - ResourceNotFoundException returns 404")
    void testDeleteAddress_AddressNotFound_Returns404() throws Exception {
        // Arrange
        doThrow(new ResourceNotFoundException("Address not found"))
                .when(userService)
                .deleteAddress(testAuthId, testAddressId);

        // Act & Assert
        mockMvc.perform(delete("/api/users/addresses/{addressId}", testAddressId)
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound());

        verify(userService, times(1)).deleteAddress(testAuthId, testAddressId);
    }

    @Test
    @DisplayName("DELETE /api/users/addresses/{addressId} - Missing X-User-Id header returns 400")
    void testDeleteAddress_MissingHeader_Returns400() throws Exception {
        // Act & Assert
        mockMvc.perform(delete("/api/users/addresses/{addressId}", testAddressId)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest());

        verify(userService, never()).deleteAddress(anyString(), any(UUID.class));
    }

    @Test
    @DisplayName("GET /api/users/profile - Returns profile with multiple addresses")
    void testGetProfile_WithMultipleAddresses_Returns200() throws Exception {
        // Arrange
        AddressDto address1 = AddressDto.builder()
                .id(UUID.randomUUID())
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();

        AddressDto address2 = AddressDto.builder()
                .id(UUID.randomUUID())
                .street("456 Oak Ave")
                .city("Chicago")
                .state("IL")
                .zipCode("60601")
                .country("USA")
                .isDefault(false)
                .build();

        mockProfileResponse.setAddresses(List.of(address1, address2));
        when(userService.getProfileByAuthId(testAuthId)).thenReturn(mockProfileResponse);

        // Act & Assert
        mockMvc.perform(get("/api/users/profile")
                        .header("X-User-Id", testAuthId)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.addresses").isArray())
                .andExpect(jsonPath("$.addresses.length()").value(2))
                .andExpect(jsonPath("$.addresses[0].city").value("Springfield"))
                .andExpect(jsonPath("$.addresses[1].city").value("Chicago"));

        verify(userService, times(1)).getProfileByAuthId(testAuthId);
    }
}