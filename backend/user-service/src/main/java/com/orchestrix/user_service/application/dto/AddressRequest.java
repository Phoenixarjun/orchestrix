package com.orchestrix.user_service.application.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class AddressRequest {
    @NotBlank(message = "Street cannot be blank")
    private String street;
    
    @NotBlank(message = "City cannot be blank")
    private String city;
    
    @NotBlank(message = "State cannot be blank")
    private String state;
    
    @NotBlank(message = "Zip code cannot be blank")
    private String zipCode;
    
    @NotBlank(message = "Country cannot be blank")
    private String country;
    
    private boolean isDefault;
}
