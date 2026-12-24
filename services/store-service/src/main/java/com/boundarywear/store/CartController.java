package com.boundarywear.store;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/cart")
class CartController {
    record Add(@NotNull UUID variantId, @Min(1) @Max(10) int quantity) {}

    record Change(@Min(1) @Max(10) int quantity) {}

    record Cart(List<Map<String, Object>> items, long totalPaise) {}

    private final JdbcClient jdbc;

    CartController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    Cart get(@AuthenticationPrincipal Jwt jwt) {
        var items = jdbc.sql("""
                SELECT ci.id, ci.quantity, p.name, v.size, v.colour, p.price_paise
                FROM carts c
                JOIN cart_items ci ON ci.cart_id = c.id
                JOIN product_variants v ON v.id = ci.variant_id
                JOIN products p ON p.id = v.product_id
                WHERE c.user_id = :user
                ORDER BY p.name, v.size, ci.id""")
            .param("user", user(jwt)).query().listOfRows();
        long total = items.stream()
            .mapToLong(i -> ((Number) i.get("price_paise")).longValue() * ((Number) i.get("quantity")).intValue())
            .sum();
        return new Cart(items, total);
    }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Cart add(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Add body) {
        // The upsert locks this user's cart row, so two quick clicks cannot create two lines
        UUID cart = jdbc.sql("""
                INSERT INTO carts (user_id) VALUES (:user)
                ON CONFLICT (user_id) DO UPDATE SET user_id = excluded.user_id
                RETURNING id""")
            .param("user", user(jwt)).query(UUID.class).single();
        var existing = jdbc.sql("SELECT quantity FROM cart_items WHERE cart_id = :cart AND variant_id = :variant AND design_id IS NULL")
            .param("cart", cart).param("variant", body.variantId())
            .query(Integer.class).optional();
        int quantity = existing.orElse(0) + body.quantity();
        checkStock(body.variantId(), quantity);
        String sql = existing.isPresent()
            ? "UPDATE cart_items SET quantity = :quantity WHERE cart_id = :cart AND variant_id = :variant AND design_id IS NULL"
            : "INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (:cart, :variant, :quantity)";
        jdbc.sql(sql).param("cart", cart).param("variant", body.variantId()).param("quantity", quantity).update();
        return get(jwt);
    }

    @PatchMapping("/items/{id}")
    @Transactional
    Cart change(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Change body) {
        UUID variant = jdbc.sql("""
                SELECT ci.variant_id FROM cart_items ci JOIN carts c ON c.id = ci.cart_id
                WHERE ci.id = :id AND c.user_id = :user""")
            .param("id", id).param("user", user(jwt))
            .query(UUID.class).optional().orElseThrow(this::notFound);
        checkStock(variant, body.quantity());
        jdbc.sql("UPDATE cart_items SET quantity = :quantity WHERE id = :id")
            .param("quantity", body.quantity()).param("id", id).update();
        return get(jwt);
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        int deleted = jdbc.sql("DELETE FROM cart_items WHERE id = :id AND cart_id IN (SELECT id FROM carts WHERE user_id = :user)")
            .param("id", id).param("user", user(jwt)).update();
        if (deleted == 0) {
            throw notFound();
        }
    }

    private void checkStock(UUID variant, int quantity) {
        int stock = jdbc.sql("SELECT stock FROM product_variants WHERE id = :id")
            .param("id", variant).query(Integer.class).optional().orElseThrow(this::notFound);
        if (quantity > Math.min(stock, 10)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Not enough stock");
        }
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found");
    }

    private static UUID user(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
