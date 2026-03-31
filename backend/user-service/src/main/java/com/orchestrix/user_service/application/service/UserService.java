package com.orchestrix.user_service.application.service;

import com.orchestrix.user_service.application.dto.AddressDto;
import com.orchestrix.user_service.application.dto.AddressRequest;
import com.orchestrix.user_service.application.dto.UpdateProfileRequest;
import com.orchestrix.user_service.application.dto.UserProfileResponse;

import java.util.List;
import java.util.UUID;

public interface UserService {
    UserProfileResponse getProfileByAuthId(String authId);
    UserProfileResponse updateProfile(String authId, UpdateProfileRequest request);

    // Bulk endpoint for cross-service orchestration (used by engagement-service)
    List<UserProfileResponse> getUsersBatch(List<String> authIds);

    // NEW ADDRESS METHODS
    AddressDto addAddress(String authId, AddressRequest request);
    AddressDto updateAddress(String authId, UUID addressId, AddressRequest request);
    void deleteAddress(String authId, UUID addressId);
    List<AddressDto> getAddresses(String authId);
}
