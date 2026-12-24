package com.boundarywear.store;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/addresses")
class AddressController {
    record NewAddress(@NotBlank @Size(max = 200) String line1, @Size(max = 200) String line2,
                      @NotBlank @Size(max = 80) String city, @NotBlank @Size(max = 80) String state,
                      @NotBlank @Pattern(regexp = "\\d{6}") String pincode) {}

    private final JdbcClient jdbc;

    AddressController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    List<Map<String, Object>> list(@AuthenticationPrincipal Jwt jwt) {
        return jdbc.sql("SELECT id, line1, line2, city, state, pincode FROM addresses WHERE user_id = :user")
            .param("user", UUID.fromString(jwt.getSubject())).query().listOfRows();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, UUID> add(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NewAddress a) {
        UUID id = jdbc.sql("""
                INSERT INTO addresses (user_id, line1, line2, city, state, pincode)
                VALUES (:user, :line1, :line2, :city, :state, :pincode) RETURNING id""")
            .param("user", UUID.fromString(jwt.getSubject()))
            .param("line1", a.line1()).param("line2", a.line2()).param("city", a.city())
            .param("state", a.state()).param("pincode", a.pincode())
            .query(UUID.class).single();
        return Map.of("id", id);
    }
}
