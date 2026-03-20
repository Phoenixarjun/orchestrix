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

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final AddressRepository addressRepository; // <-- Added this!

    @Override
    @Transactional
    public UserProfileResponse getProfileByAuthId(String authId) {
        User user = userRepository.findByAuthId(authId)
                .orElseGet(() -> createEmptyProfile(authId));
        return mapToResponse(user);
    }

    @Override
    @Transactional
    public UserProfileResponse updateProfile(String authId, UpdateProfileRequest request) {
        User user = userRepository.findByAuthId(authId)
                .orElseGet(() -> createEmptyProfile(authId));

        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setPhoneNumber(request.getPhoneNumber());
        user.setProfileImageUrl(request.getProfileImageUrl());

        User savedUser = userRepository.save(user);
        return mapToResponse(savedUser);
    }

    // ==========================================
    // NEW ADDRESS LOGIC
    // ==========================================

    @Override
    @Transactional
    public AddressDto addAddress(String authId, AddressRequest request) {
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
                .profileImageUrl(user.getProfileImageUrl())
                .addresses(user.getAddresses() != null ? 
                        user.getAddresses().stream()
                        .map(this::mapToAddressDto)
                        .collect(Collectors.toList()) : java.util.Collections.emptyList())
                .build();
    }
}
