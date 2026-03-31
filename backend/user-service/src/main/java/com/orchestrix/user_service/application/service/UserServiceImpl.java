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
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final AddressRepository addressRepository; // <-- Added this!

    @Override
    @Transactional(readOnly = true)
    public UserProfileResponse getProfileByAuthId(String authId) {
        User user = userRepository.findByAuthId(authId)
                .orElseGet(() -> createEmptyProfile(authId));
        return mapToResponse(user);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserProfileResponse> getUsersBatch(List<String> authIds) {
        if (authIds == null || authIds.isEmpty()) {
            return Collections.emptyList();
        }
        log.info("[USER_SVC] Batch fetching {} user profiles in chunked queries", authIds.size());

        // SQL IN clause safety: chunk into groups of 500 to stay within DB parameter limits.
        // Most SQL databases (PostgreSQL, Oracle) reject IN clauses with > 1000 parameters.
        final int CHUNK_SIZE = 500;
        List<List<String>> partitions = new java.util.ArrayList<>();
        for (int i = 0; i < authIds.size(); i += CHUNK_SIZE) {
            partitions.add(authIds.subList(i, Math.min(i + CHUNK_SIZE, authIds.size())));
        }

        return partitions.stream()
                // Each chunk fires one single JOIN query (N+1 eliminated by @EntityGraph)
                .flatMap(chunk -> userRepository.findAllByAuthIdIn(chunk).stream())
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public UserProfileResponse updateProfile(String authId, UpdateProfileRequest request) {
        log.info("[USER_SVC] Updating profile for user authId={}", authId);
        User user = userRepository.findByAuthId(authId)
                .orElseGet(() -> createEmptyProfile(authId));

        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setPhoneNumber(request.getPhoneNumber());
        user.setEmail(request.getEmail());
        user.setProfileImageUrl(request.getProfileImageUrl());

        User savedUser = userRepository.save(user);
        log.info("[USER_SVC] Profile updated successfully for user authId={}", authId);
        return mapToResponse(savedUser);
    }

    // ==========================================
    // NEW ADDRESS LOGIC
    // ==========================================

    @Override
    @Transactional
    public AddressDto addAddress(String authId, AddressRequest request) {
        log.info("[USER_SVC] Adding new address for user authId={}", authId);
        User user = userRepository.findByAuthId(authId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // If this is the user's first address, make it default automatically
        boolean isFirstAddress = user.getAddresses().isEmpty();
        boolean shouldBeDefault = request.isDefault() || isFirstAddress;

        if (shouldBeDefault) {
            removeExistingDefault(user);
        }

        Address address = Address.builder()
                .user(user)
                .street(request.getStreet())
                .city(request.getCity())
                .state(request.getState())
                .zipCode(request.getZipCode())
                .country(request.getCountry())
                .isDefault(shouldBeDefault)
                .build();

        Address savedAddress = addressRepository.save(address);
        return mapToAddressDto(savedAddress);
    }

    @Override
    @Transactional
    public AddressDto updateAddress(String authId, UUID addressId, AddressRequest request) {
        log.info("[USER_SVC] Updating address {} for user authId={}", addressId, authId);
        User user = userRepository.findByAuthId(authId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Address address = addressRepository.findById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found"));

        // Security Check: Ensure the address actually belongs to this user!
        if (!address.getUser().getId().equals(user.getId())) {
            throw new ForbiddenAccessException("Unauthorized access to address");
        }

        if (request.isDefault() && !address.isDefault()) {
            removeExistingDefault(user);
        }

        address.setStreet(request.getStreet());
        address.setCity(request.getCity());
        address.setState(request.getState());
        address.setZipCode(request.getZipCode());
        address.setCountry(request.getCountry());
        address.setDefault(request.isDefault());

        Address updatedAddress = addressRepository.save(address);
        return mapToAddressDto(updatedAddress);
    }

    @Override
    @Transactional
    public void deleteAddress(String authId, UUID addressId) {
        log.info("[USER_SVC] Deleting address {} for user authId={}", addressId, authId);
        User user = userRepository.findByAuthId(authId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Address address = addressRepository.findById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found"));

        if (!address.getUser().getId().equals(user.getId())) {
            throw new ForbiddenAccessException("Unauthorized access to address");
        }

        addressRepository.delete(address);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AddressDto> getAddresses(String authId) {
        User user = userRepository.findByAuthId(authId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return user.getAddresses().stream()
                .map(this::mapToAddressDto)
                .collect(Collectors.toList());
    }

    // ==========================================
    // HELPER METHODS
    // ==========================================

    private void removeExistingDefault(User user) {
        user.getAddresses().forEach(addr -> addr.setDefault(false));
        // Changes are saved automatically because of @Transactional and Hibernate dirty checking!
    }

    private User createEmptyProfile(String authId) {
        User newUser = User.builder()
                .authId(authId)
                .build();
        return userRepository.save(newUser);
    }

    private AddressDto mapToAddressDto(Address addr) {
        return AddressDto.builder()
                .id(addr.getId())
                .street(addr.getStreet())
                .city(addr.getCity())
                .state(addr.getState())
                .zipCode(addr.getZipCode())
                .country(addr.getCountry())
                .isDefault(addr.isDefault())
                .build();
    }

    private UserProfileResponse mapToResponse(User user) {
        return UserProfileResponse.builder()
                .id(user.getId())
                .authId(user.getAuthId())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .phoneNumber(user.getPhoneNumber())
                .email(user.getEmail())
                .profileImageUrl(user.getProfileImageUrl())
                .addresses(user.getAddresses() != null ? 
                        user.getAddresses().stream()
                        .map(this::mapToAddressDto)
                        .collect(Collectors.toList()) : java.util.Collections.emptyList())
                .build();
    }
}
