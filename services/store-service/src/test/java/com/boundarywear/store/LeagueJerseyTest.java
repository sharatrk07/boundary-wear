package com.boundarywear.store;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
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
class LeagueJerseyTest {
    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired AuthController auth;
    @Autowired CartController carts;
    @Autowired AddressController addresses;
    @Autowired OrderService orders;
    @Autowired JwtDecoder decoder;
    @Autowired JdbcClient jdbc;

    private Jwt register(String email) {
        return decoder.decode(auth.register(new AuthController.Register(email, "password123", "Test")).token());
    }

    private UUID jerseyVariant() {
        return jdbc.sql("""
                SELECT v.id FROM product_variants v JOIN products p ON p.id = v.product_id
                WHERE p.league_team_code = 'blaze' AND v.size = 'M'""")
            .query(UUID.class).single();
    }

    @Test
    void differentNamesStaySeparateFromCartToOrder() {
        var jwt = register("league@example.com");
        var variant = jerseyVariant();

        carts.add(jwt, new CartController.Add(variant, 1, "Vijay", 18));
        carts.add(jwt, new CartController.Add(variant, 1, "vijay", 18));
        var cart = carts.add(jwt, new CartController.Add(variant, 1, "Arjun", 7));

        assertThat(cart.items()).hasSize(2);
        assertThat(cart.items()).extracting(i -> i.get("custom_name")).containsExactlyInAnyOrder("VIJAY", "ARJUN");

        var address = addresses.add(jwt, new AddressController.NewAddress("1 Test Road", null, "Bengaluru", "Karnataka", "560001"));
        var order = orders.checkout(UUID.fromString(jwt.getSubject()), (UUID) address.get("id"), "league-key");
        var paid = orders.pay(UUID.fromString(jwt.getSubject()), ((Number) order.get("id")).longValue());

        assertThat(paid.get("status")).isEqualTo("PAID");
        assertThat((List<?>) paid.get("items")).hasSize(2);
    }

    @Test
    void aLeagueJerseyNeedsANameAndNumber() {
        var jwt = register("noname@example.com");

        assertThatThrownBy(() -> carts.add(jwt, new CartController.Add(jerseyVariant(), 1, null, null)))
            .isInstanceOf(ResponseStatusException.class);
    }
}
