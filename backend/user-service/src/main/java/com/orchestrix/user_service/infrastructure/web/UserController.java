package com.orchestrix.user_service.infrastructure.web;

import com.orchestrix.user_service.application.dto.AddressDto;
import com.orchestrix.user_service.application.dto.AddressRequest;
import com.orchestrix.user_service.application.dto.UpdateProfileRequest;
import com.orchestrix.user_service.application.dto.UserProfileResponse;
import com.orchestrix.user_service.application.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    // --- PROFILE ENDPOINTS ---

    @GetMapping("/profile")
    public ResponseEntity<UserProfileResponse> getProfile(@RequestHeader("X-User-Id") String authId) {
        return ResponseEntity.ok(userService.getProfileByAuthId(authId));
    }

    @GetMapping("/{authId}")
    public ResponseEntity<UserProfileResponse> getUserByAuthId(@PathVariable String authId) {
        return ResponseEntity.ok(userService.getProfileByAuthId(authId));
    }

    @PutMapping("/profile")
    public ResponseEntity<UserProfileResponse> updateProfile(
            @RequestHeader("X-User-Id") String authId,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(userService.updateProfile(authId, request));
    }

    // --- ADDRESS ENDPOINTS ---

    @GetMapping("/addresses")
    public ResponseEntity<List<AddressDto>> getAddresses(@RequestHeader("X-User-Id") String authId) {
        return ResponseEntity.ok(userService.getAddresses(authId));
    }

    @PostMapping("/addresses")
    public ResponseEntity<AddressDto> addAddress(
            @RequestHeader("X-User-Id") String authId,
            @Valid @RequestBody AddressRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.addAddress(authId, request));
    }

    @PutMapping("/addresses/{addressId}")
    public ResponseEntity<AddressDto> updateAddress(
            @RequestHeader("X-User-Id") String authId,
            @PathVariable UUID addressId,
            @Valid @RequestBody AddressRequest request) {
        return ResponseEntity.ok(userService.updateAddress(authId, addressId, request));
    }

    @DeleteMapping("/addresses/{addressId}")
    public ResponseEntity<Void> deleteAddress(
            @RequestHeader("X-User-Id") String authId,
            @PathVariable UUID addressId) {
        userService.deleteAddress(authId, addressId);
        return ResponseEntity.noContent().build();
    }
}
