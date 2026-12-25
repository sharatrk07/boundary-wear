package com.boundarywear.store;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import java.util.Locale;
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
    record Add(@NotNull UUID variantId, @Min(1) @Max(10) int quantity,
               @Pattern(regexp = "[\\p{L} ]{1,10}") String name, @Min(0) @Max(99) Integer number) {}

    record Change(@Min(1) @Max(10) int quantity) {}

    record Cart(List<Map<String, Object>> items, long totalPaise) {}

    private final JdbcClient jdbc;

    CartController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    Cart get(@AuthenticationPrincipal Jwt jwt) {
        var items = jdbc.sql("""
                SELECT ci.id, ci.quantity, p.name, v.size, v.colour, p.price_paise,
                       d.design->>'name' AS custom_name, d.design->>'number' AS custom_number
                FROM carts c
                JOIN cart_items ci ON ci.cart_id = c.id
                JOIN product_variants v ON v.id = ci.variant_id
                JOIN products p ON p.id = v.product_id
                LEFT JOIN designs d ON d.id = ci.design_id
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
        UUID design = design(user(jwt), body);
        var existing = jdbc.sql("""
                SELECT id, quantity FROM cart_items
                WHERE cart_id = :cart AND variant_id = :variant AND design_id IS NOT DISTINCT FROM CAST(:design AS uuid)""")
            .param("cart", cart).param("variant", body.variantId()).param("design", design)
            .query().listOfRows().stream().findFirst();
        UUID line = existing.map(row -> (UUID) row.get("id")).orElse(null);
        int quantity = body.quantity() + existing.map(row -> ((Number) row.get("quantity")).intValue()).orElse(0);
        checkStock(body.variantId(), quantity + otherLines(cart, body.variantId(), line));
        if (line == null) {
            jdbc.sql("INSERT INTO cart_items (cart_id, variant_id, design_id, quantity) VALUES (:cart, :variant, CAST(:design AS uuid), :quantity)")
                .param("cart", cart).param("variant", body.variantId()).param("design", design).param("quantity", quantity).update();
        } else {
            jdbc.sql("UPDATE cart_items SET quantity = :quantity WHERE id = :id")
                .param("quantity", quantity).param("id", line).update();
        }
        return get(jwt);
    }

    @PatchMapping("/items/{id}")
    @Transactional
    Cart change(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Change body) {
        var row = jdbc.sql("""
                SELECT ci.cart_id, ci.variant_id FROM cart_items ci JOIN carts c ON c.id = ci.cart_id
                WHERE ci.id = :id AND c.user_id = :user""")
            .param("id", id).param("user", user(jwt))
            .query().listOfRows().stream().findFirst().orElseThrow(this::notFound);
        UUID variant = (UUID) row.get("variant_id");
        checkStock(variant, body.quantity() + otherLines((UUID) row.get("cart_id"), variant, id));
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

    /**
     * League jerseys carry a printed name and number, stored as a design. Returns
     * null for every other product, and reuses the design if this buyer has one.
     */
    private UUID design(UUID user, Add body) {
        var product = jdbc.sql("""
                SELECT p.id, p.league_team_code FROM product_variants v
                JOIN products p ON p.id = v.product_id WHERE v.id = :id""")
            .param("id", body.variantId()).query().listOfRows().stream().findFirst().orElseThrow(this::notFound);
        boolean league = product.get("league_team_code") != null;
        boolean printed = body.name() != null && !body.name().isBlank() && body.number() != null;
        if (!league) {
            if (body.name() != null || body.number() != null) {
                throw badRequest("This product cannot be printed with a name");
            }
            return null;
        }
        if (!printed) {
            throw badRequest("Enter a name and a number for this jersey");
        }
        String name = body.name().strip().toUpperCase(Locale.ROOT);
        var found = jdbc.sql("""
                SELECT id FROM designs WHERE user_id = :user AND product_id = :product
                AND design = jsonb_build_object('name', CAST(:name AS text), 'number', CAST(:number AS int))
                LIMIT 1""")
            .param("user", user).param("product", product.get("id")).param("name", name).param("number", body.number())
            .query(UUID.class).optional();
        return found.orElseGet(() -> jdbc.sql("""
                INSERT INTO designs (user_id, product_id, design, surcharge_paise)
                VALUES (:user, :product, jsonb_build_object('name', CAST(:name AS text), 'number', CAST(:number AS int)), 0)
                RETURNING id""")
            .param("user", user).param("product", product.get("id")).param("name", name).param("number", body.number())
            .query(UUID.class).single());
    }

    /** How many of this size are in the cart on other lines, such as with another name. */
    private int otherLines(UUID cart, UUID variant, UUID line) {
        return jdbc.sql("""
                SELECT coalesce(sum(quantity), 0) FROM cart_items
                WHERE cart_id = :cart AND variant_id = :variant AND id IS DISTINCT FROM CAST(:line AS uuid)""")
            .param("cart", cart).param("variant", variant).param("line", line).query(Integer.class).single();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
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
