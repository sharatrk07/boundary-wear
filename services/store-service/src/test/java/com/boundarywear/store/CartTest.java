package com.boundarywear.store;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest
@Testcontainers
class CartTest {
    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired AuthController auth;
    @Autowired CartController carts;
    @Autowired JwtDecoder decoder;
    @Autowired JdbcClient jdbc;

    private Jwt newUser(String email) {
        return decoder.decode(auth.register(new AuthController.Register(email, "password123", "Test")).token());
    }

    @Test
    void addsMergesAndProtectsItems() {
        var alice = newUser("alice@example.com");
        var bob = newUser("bob@example.com");
        UUID variant = jdbc.sql("SELECT id FROM product_variants WHERE stock >= 10 LIMIT 1").query(UUID.class).single();

        carts.add(alice, new CartController.Add(variant, 2, null, null));
        var cart = carts.add(alice, new CartController.Add(variant, 3, null, null));
        assertThat(cart.items()).hasSize(1);
        assertThat(cart.items().getFirst().get("quantity")).isEqualTo(5);

        assertThatThrownBy(() -> carts.add(alice, new CartController.Add(variant, 6, null, null)))
            .isInstanceOf(ResponseStatusException.class);

        var item = (UUID) cart.items().getFirst().get("id");
        assertThatThrownBy(() -> carts.remove(bob, item)).isInstanceOf(ResponseStatusException.class);
        carts.remove(alice, item);
        assertThat(carts.get(alice).items()).isEmpty();
    }
}
