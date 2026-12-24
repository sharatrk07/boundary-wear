package com.boundarywear.store;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest
@Testcontainers
class AuthTest {
    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired AuthController auth;
    @Autowired JwtDecoder decoder;

    @Test
    void registerThenLogin() {
        var email = "Test@Example.com";
        var token = auth.register(new AuthController.Register(email, "password123", "Test")).token();
        assertThat(decoder.decode(token).getClaimAsString("role")).isEqualTo("CUSTOMER");

        assertThat(auth.login(new AuthController.Login("test@example.com", "password123")).token()).isNotBlank();

        assertThatThrownBy(() -> auth.login(new AuthController.Login(email, "wrong-password")))
            .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> auth.register(new AuthController.Register(email, "password123", "Again")))
            .isInstanceOf(ResponseStatusException.class);
    }
}
