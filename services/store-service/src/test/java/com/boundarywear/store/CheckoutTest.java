package com.boundarywear.store;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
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
class CheckoutTest {
    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired AuthController auth;
    @Autowired CartController carts;
    @Autowired AddressController addresses;
    @Autowired OrderService orders;
    @Autowired JwtDecoder decoder;
    @Autowired JdbcClient jdbc;

    private record Buyer(UUID id, UUID address) {}

    private Buyer buyer(String email, UUID variant) {
        Jwt jwt = decoder.decode(auth.register(new AuthController.Register(email, "password123", "Test")).token());
        carts.add(jwt, new CartController.Add(variant, 1, null, null));
        var address = addresses.add(jwt, new AddressController.NewAddress("1 Test Road", null, "Bengaluru", "Karnataka", "560001"));
        return new Buyer(UUID.fromString(jwt.getSubject()), address.get("id"));
    }

    private UUID lastUnit(int skip) {
        UUID variant = jdbc.sql("SELECT id FROM product_variants ORDER BY id LIMIT 1 OFFSET :skip")
            .param("skip", skip).query(UUID.class).single();
        jdbc.sql("UPDATE product_variants SET stock = 1 WHERE id = :id").param("id", variant).update();
        return variant;
    }

    private int stock(UUID variant) {
        return jdbc.sql("SELECT stock FROM product_variants WHERE id = :id").param("id", variant).query(Integer.class).single();
    }

    @Test
    void twentyBuyersOneItem() throws Exception {
        var variant = lastUnit(0);
        List<Callable<Boolean>> attempts = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            var b = buyer("rush" + i + "@example.com", variant);
            attempts.add(() -> {
                try {
                    orders.checkout(b.id(), b.address(), "key");
                    return true;
                } catch (ResponseStatusException soldOut) {
                    return false;
                }
            });
        }
        int won = 0;
        try (var pool = Executors.newFixedThreadPool(20)) {
            for (var result : pool.invokeAll(attempts)) {
                if (result.get()) won++;
            }
        }
        assertThat(won).isEqualTo(1);
    }

    @Test
    void retryIsSafeAndPaymentTakesStockOnce() {
        var variant = lastUnit(1);
        var b = buyer("pay@example.com", variant);

        var first = orders.checkout(b.id(), b.address(), "same-key");
        var again = orders.checkout(b.id(), b.address(), "same-key");
        assertThat(again.get("id")).isEqualTo(first.get("id"));

        long id = ((Number) first.get("id")).longValue();
        orders.pay(b.id(), id);
        orders.pay(b.id(), id);
        assertThat(stock(variant)).isZero();
    }

    @Test
    void expiredReservationCannotBePaid() {
        var variant = lastUnit(2);
        var b = buyer("late@example.com", variant);
        long id = ((Number) orders.checkout(b.id(), b.address(), "late").get("id")).longValue();
        jdbc.sql("UPDATE stock_reservations SET expires_at = now() - interval '1 minute' WHERE order_id = :id")
            .param("id", id).update();

        assertThatThrownBy(() -> orders.pay(b.id(), id)).isInstanceOf(ResponseStatusException.class);
        orders.expireUnpaid();
        assertThat(orders.get(b.id(), id).get("status")).isEqualTo("EXPIRED");
        assertThat(stock(variant)).isEqualTo(1);
    }
}
