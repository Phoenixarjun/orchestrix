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
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("User Controller Unit Tests")
class UserControllerTest {

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;

    @Mock
    private UserService userService;

    @InjectMocks
    private UserController userController;

    private static final String BASE_URL = "/api/users";

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(userController).build();
        objectMapper = new ObjectMapper();
    }

    // ==========================================
    // PROFILE ENDPOINT TESTS
    // ==========================================

    @Test
    @DisplayName("GET /profile - Returns 200 with user profile")
    void getProfile_Returns200() throws Exception {
        String authId = "auth-user-123";
        UserProfileResponse response = UserProfileResponse.builder()
                .id(UUID.randomUUID())
                .authId(authId)
                .firstName("John")
                .lastName("Doe")
                .phoneNumber("555-1234")
                .email("john@example.com")
                .addresses(new ArrayList<>())
                .build();

        when(userService.getProfileByAuthId(authId)).thenReturn(response);

        mockMvc.perform(get(BASE_URL + "/profile")
                        .header("X-User-Id", authId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("John"))
                .andExpect(jsonPath("$.lastName").value("Doe"));

        verify(userService, times(1)).getProfileByAuthId(authId);
    }

    @Test
    @DisplayName("GET /profile - Missing header returns 400")
    void getProfile_MissingHeader_Returns400() throws Exception {
        mockMvc.perform(get(BASE_URL + "/profile"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).getProfileByAuthId(any());
    }

    @Test
    @DisplayName("GET /{authId} - Returns 200 with user profile by authId")
    void getUserByAuthId_Returns200() throws Exception {
        String authId = "auth-user-456";
        UserProfileResponse response = UserProfileResponse.builder()
                .id(UUID.randomUUID())
                .authId(authId)
                .firstName("Jane")
                .lastName("Smith")
                .addresses(new ArrayList<>())
                .build();

        when(userService.getProfileByAuthId(authId)).thenReturn(response);

        mockMvc.perform(get(BASE_URL + "/" + authId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Jane"));

        verify(userService, times(1)).getProfileByAuthId(authId);
    }

    @Test
    @DisplayName("GET /batch - Returns 200 with batch user profiles")
    void getUsersBatch_Returns200() throws Exception {
        List<UserProfileResponse> responses = List.of(
                UserProfileResponse.builder().id(UUID.randomUUID()).authId("auth-1").firstName("User").lastName("One").addresses(new ArrayList<>()).build(),
                UserProfileResponse.builder().id(UUID.randomUUID()).authId("auth-2").firstName("User").lastName("Two").addresses(new ArrayList<>()).build()
        );

        when(userService.getUsersBatch(anyList())).thenReturn(responses);

        mockMvc.perform(get(BASE_URL + "/batch")
                        .param("ids", "auth-1,auth-2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        verify(userService, times(1)).getUsersBatch(anyList());
    }

    @Test
    @DisplayName("GET /batch - Missing ids parameter returns 400")
    void getUsersBatch_MissingParam_Returns400() throws Exception {
        mockMvc.perform(get(BASE_URL + "/batch"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).getUsersBatch(any());
    }

    @Test
    @DisplayName("GET /batch - Empty ids returns 400 (blank param treated as missing)")
    void getUsersBatch_EmptyParam_Returns400() throws Exception {
        mockMvc.perform(get(BASE_URL + "/batch")
                        .param("ids", ""))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("PUT /profile - Returns 200 with updated profile")
    void updateProfile_Returns200() throws Exception {
        String authId = "auth-user-789";
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName("Updated");
        request.setLastName("Name");
        request.setPhoneNumber("555-9999");

        UserProfileResponse response = UserProfileResponse.builder()
                .id(UUID.randomUUID())
                .authId(authId)
                .firstName("Updated")
                .lastName("Name")
                .phoneNumber("555-9999")
                .addresses(new ArrayList<>())
                .build();

        when(userService.updateProfile(eq(authId), any(UpdateProfileRequest.class))).thenReturn(response);

        mockMvc.perform(put(BASE_URL + "/profile")
                        .header("X-User-Id", authId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Updated"));

        verify(userService, times(1)).updateProfile(eq(authId), any(UpdateProfileRequest.class));
    }

    @Test
    @DisplayName("PUT /profile - Invalid payload returns 400")
    void updateProfile_InvalidPayload_Returns400() throws Exception {
        String invalidJson = "{}";

        mockMvc.perform(put(BASE_URL + "/profile")
                        .header("X-User-Id", "auth-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidJson))
                .andExpect(status().isBadRequest());
    }

    // ==========================================
    // ADDRESS ENDPOINT TESTS
    // ==========================================

    @Test
    @DisplayName("GET /addresses - Returns 200 with list of addresses")
    void getAddresses_Returns200() throws Exception {
        String authId = "auth-user-addr";
        List<AddressDto> addresses = List.of(
                AddressDto.builder()
                        .id(UUID.randomUUID())
                        .street("123 Main St")
                        .city("Springfield")
                        .state("IL")
                        .zipCode("62701")
                        .country("USA")
                        .isDefault(true)
                        .build()
        );

        when(userService.getAddresses(authId)).thenReturn(addresses);

        mockMvc.perform(get(BASE_URL + "/addresses")
                        .header("X-User-Id", authId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].street").value("123 Main St"))
                .andExpect(jsonPath("$[0].city").value("Springfield"));

        verify(userService, times(1)).getAddresses(authId);
    }

    @Test
    @DisplayName("GET /addresses - Missing header returns 400")
    void getAddresses_MissingHeader_Returns400() throws Exception {
        mockMvc.perform(get(BASE_URL + "/addresses"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).getAddresses(any());
    }

    @Test
    @DisplayName("GET /addresses - User not found returns 404")
    void getAddresses_UserNotFound_Returns404() throws Exception {
        String authId = "nonexistent-user";
        when(userService.getAddresses(authId)).thenThrow(new ResourceNotFoundException("User not found"));

        mockMvc.perform(get(BASE_URL + "/addresses")
                        .header("X-User-Id", authId))
                .andExpect(status().isNotFound());

        verify(userService, times(1)).getAddresses(authId);
    }

    @Test
    @DisplayName("POST /addresses - Returns 201 with created address")
    void addAddress_Returns201() throws Exception {
        String authId = "auth-user-new-addr";
        AddressRequest request = new AddressRequest();
        request.setStreet("456 Oak Ave");
        request.setCity("Chicago");
        request.setState("IL");
        request.setZipCode("60601");
        request.setCountry("USA");
        request.setDefault(true);

        AddressDto response = AddressDto.builder()
                .id(UUID.randomUUID())
                .street("456 Oak Ave")
                .city("Chicago")
                .state("IL")
                .zipCode("60601")
                .country("USA")
                .isDefault(true)
                .build();

        when(userService.addAddress(eq(authId), any(AddressRequest.class))).thenReturn(response);

        mockMvc.perform(post(BASE_URL + "/addresses")
                        .header("X-User-Id", authId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.street").value("456 Oak Ave"))
                .andExpect(jsonPath("$.city").value("Chicago"));

        verify(userService, times(1)).addAddress(eq(authId), any(AddressRequest.class));
    }

    @Test
    @DisplayName("POST /addresses - Invalid payload returns 400")
    void addAddress_InvalidPayload_Returns400() throws Exception {
        String invalidJson = "{}";

        mockMvc.perform(post(BASE_URL + "/addresses")
                        .header("X-User-Id", "auth-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidJson))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("PUT /addresses/{id} - Returns 200 with updated address")
    void updateAddress_Returns200() throws Exception {
        String authId = "auth-user-update-addr";
        UUID addressId = UUID.randomUUID();
        AddressRequest request = new AddressRequest();
        request.setStreet("789 Elm St");
        request.setCity("Boston");
        request.setState("MA");
        request.setZipCode("02101");
        request.setCountry("USA");
        request.setDefault(false);

        AddressDto response = AddressDto.builder()
                .id(addressId)
                .street("789 Elm St")
                .city("Boston")
                .state("MA")
                .zipCode("02101")
                .country("USA")
                .isDefault(false)
                .build();

        when(userService.updateAddress(eq(authId), eq(addressId), any(AddressRequest.class))).thenReturn(response);

        mockMvc.perform(put(BASE_URL + "/addresses/" + addressId)
                        .header("X-User-Id", authId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.street").value("789 Elm St"));

        verify(userService, times(1)).updateAddress(eq(authId), eq(addressId), any(AddressRequest.class));
    }

    @Test
    @DisplayName("PUT /addresses/{id} - Address not found returns 404")
    void updateAddress_NotFound_Returns404() throws Exception {
        String authId = "auth-user-404";
        UUID addressId = UUID.randomUUID();
        AddressRequest request = createValidAddressRequest();

        when(userService.updateAddress(eq(authId), eq(addressId), any(AddressRequest.class)))
                .thenThrow(new ResourceNotFoundException("Address not found"));

        mockMvc.perform(put(BASE_URL + "/addresses/" + addressId)
                        .header("X-User-Id", authId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound());

        verify(userService, times(1)).updateAddress(eq(authId), eq(addressId), any(AddressRequest.class));
    }

    @Test
    @DisplayName("PUT /addresses/{id} - Forbidden access returns 403")
    void updateAddress_Forbidden_Returns403() throws Exception {
        String authId = "auth-user-forbidden";
        UUID addressId = UUID.randomUUID();
        AddressRequest request = createValidAddressRequest();

        when(userService.updateAddress(eq(authId), eq(addressId), any(AddressRequest.class)))
                .thenThrow(new ForbiddenAccessException("Unauthorized"));

        mockMvc.perform(put(BASE_URL + "/addresses/" + addressId)
                        .header("X-User-Id", authId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());

        verify(userService, times(1)).updateAddress(eq(authId), eq(addressId), any(AddressRequest.class));
    }

    @Test
    @DisplayName("DELETE /addresses/{id} - Returns 204 No Content")
    void deleteAddress_Returns204() throws Exception {
        String authId = "auth-user-delete";
        UUID addressId = UUID.randomUUID();

        doNothing().when(userService).deleteAddress(authId, addressId);

        mockMvc.perform(delete(BASE_URL + "/addresses/" + addressId)
                        .header("X-User-Id", authId))
                .andExpect(status().isNoContent());

        verify(userService, times(1)).deleteAddress(authId, addressId);
    }

    @Test
    @DisplayName("DELETE /addresses/{id} - Not found returns 404")
    void deleteAddress_NotFound_Returns404() throws Exception {
        String authId = "auth-user-delete-404";
        UUID addressId = UUID.randomUUID();

        doThrow(new ResourceNotFoundException("Address not found"))
                .when(userService).deleteAddress(authId, addressId);

        mockMvc.perform(delete(BASE_URL + "/addresses/" + addressId)
                        .header("X-User-Id", authId))
                .andExpect(status().isNotFound());

        verify(userService, times(1)).deleteAddress(authId, addressId);
    }

    @Test
    @DisplayName("DELETE /addresses/{id} - Forbidden returns 403")
    void deleteAddress_Forbidden_Returns403() throws Exception {
        String authId = "auth-user-delete-forbidden";
        UUID addressId = UUID.randomUUID();

        doThrow(new ForbiddenAccessException("Unauthorized"))
                .when(userService).deleteAddress(authId, addressId);

        mockMvc.perform(delete(BASE_URL + "/addresses/" + addressId)
                        .header("X-User-Id", authId))
                .andExpect(status().isForbidden());

        verify(userService, times(1)).deleteAddress(authId, addressId);
    }

    private AddressRequest createValidAddressRequest() {
        AddressRequest request = new AddressRequest();
        request.setStreet("123 Main St");
        request.setCity("Springfield");
        request.setState("IL");
        request.setZipCode("62701");
        request.setCountry("USA");
        return request;
    }
}
