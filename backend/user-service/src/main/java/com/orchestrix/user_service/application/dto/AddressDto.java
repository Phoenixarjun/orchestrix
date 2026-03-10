package com.orchestrix.user_service.application.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AddressDto {
    private UUID id;
    private String street;
    private String city;
    private String state;
    private String zipCode;
    private String country;

    @JsonProperty("isDefault")
    private boolean isDefault;
}