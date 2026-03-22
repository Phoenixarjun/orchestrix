package com.orchestrix.user_service.application.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class UserProfileResponse {
    private UUID id;
    private String authId;
    private String firstName;
    private String lastName;
    private String phoneNumber;
    private String email;
    private String profileImageUrl;
    private List<AddressDto> addresses;
}