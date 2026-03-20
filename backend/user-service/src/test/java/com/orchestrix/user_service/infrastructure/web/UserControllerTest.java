package com.orchestrix.user_service.infrastructure.web;

import com.orchestrix.user_service.application.dto.AddressDto;
import com.orchestrix.user_service.application.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(UserController.class)
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private UserService userService;

    @Test
    void getAddresses_Success_Returns200() throws Exception {
        String authId = "user-123";
        AddressDto address = AddressDto.builder()
                .id(UUID.randomUUID())
                .street("123 Main St")
                .city("Springfield")
                .state("IL")
                .zipCode("62701")
                .country("USA")
                .isDefault(true)
                .build();

        when(userService.getAddresses(authId)).thenReturn(List.of(address));

        mockMvc.perform(get("/api/users/addresses")
                        .header("X-User-Id", authId)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].street").value("123 Main St"))
                .andExpect(jsonPath("$[0].city").value("Springfield"));

        verify(userService, times(1)).getAddresses(authId);
    }

    @Test
    void getAddresses_MissingHeader_Returns400BadRequest() throws Exception {
        // Standard Spring MVC behavior for @RequestHeader(required = true) 
        // yields a 400 Bad Request if absent.
        mockMvc.perform(get("/api/users/addresses")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest());

        verify(userService, never()).getAddresses(anyString());
    }
}