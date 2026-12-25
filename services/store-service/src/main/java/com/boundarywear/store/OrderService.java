package com.boundarywear.store;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/*
 * Lock order is always: cart, then order, then variants sorted by id.
 * Keeping one order everywhere is what prevents deadlocks.
 */
@Service
class OrderService {
    private record Line(UUID variant, UUID design, int quantity, int price) {}

    private final JdbcClient jdbc;

    OrderService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public Map<String, Object> checkout(UUID user, UUID address, String key) {
        var cart = jdbc.sql("SELECT id FROM carts WHERE user_id = :user FOR UPDATE")
            .param("user", user).query(UUID.class).optional()
            .orElseThrow(() -> conflict("Your cart is empty"));

        // A retried request with the same key returns the same order
        var existing = jdbc.sql("SELECT id FROM orders WHERE user_id = :user AND idempotency_key = :key")
            .param("user", user).param("key", key).query(Long.class).optional();
        if (existing.isPresent()) {
            return get(user, existing.get());
        }

        var lines = jdbc.sql("""
                SELECT ci.variant_id, ci.design_id, sum(ci.quantity) AS quantity, p.price_paise
                FROM cart_items ci
                JOIN product_variants v ON v.id = ci.variant_id
                JOIN products p ON p.id = v.product_id AND p.active
                WHERE ci.cart_id = :cart
                GROUP BY ci.variant_id, ci.design_id, p.price_paise
                ORDER BY ci.variant_id, ci.design_id""")
            .param("cart", cart)
            .query((rs, n) -> new Line(rs.getObject("variant_id", UUID.class), rs.getObject("design_id", UUID.class),
                rs.getInt("quantity"), rs.getInt("price_paise")))
            .list();
        if (lines.isEmpty()) {
            throw conflict("Your cart is empty");
        }

        // One unpaid order per user: release the older one first
        jdbc.sql("""
                WITH old AS (UPDATE orders SET status = 'EXPIRED'
                             WHERE user_id = :user AND status = 'PENDING_PAYMENT' RETURNING id),
                     freed AS (DELETE FROM stock_reservations WHERE order_id IN (SELECT id FROM old))
                INSERT INTO order_status_history (order_id, status) SELECT id, 'EXPIRED' FROM old""")
            .param("user", user).update();

        // One size can be on several lines (different names), so compare the total
        var wanted = lines.stream().collect(Collectors.groupingBy(Line::variant, LinkedHashMap::new,
            Collectors.summingInt(Line::quantity)));
        for (var line : wanted.entrySet()) {
            int stock = lockStock(line.getKey());
            int reserved = jdbc.sql("""
                    SELECT coalesce(sum(quantity), 0) FROM stock_reservations
                    WHERE variant_id = :variant AND expires_at > now()""")
                .param("variant", line.getKey()).query(Integer.class).single();
            if (line.getValue() > stock - reserved) {
                throw conflict("Not enough stock for an item in your cart");
            }
        }

        long total = lines.stream().mapToLong(l -> (long) l.price() * l.quantity()).sum();
        long order = jdbc.sql("""
                INSERT INTO orders (user_id, status, total_paise, shipping_address, idempotency_key)
                SELECT a.user_id, 'PENDING_PAYMENT', :total,
                       jsonb_build_object('line1', a.line1, 'line2', a.line2, 'city', a.city,
                                          'state', a.state, 'pincode', a.pincode), :key
                FROM addresses a WHERE a.id = :address AND a.user_id = :user
                RETURNING id""")
            .param("total", total).param("key", key).param("address", address).param("user", user)
            .query(Long.class).optional()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Address not found"));

        for (var line : lines) {
            jdbc.sql("""
                    INSERT INTO order_items (order_id, variant_id, design_id, quantity, unit_price_paise)
                    VALUES (:o, :v, CAST(:d AS uuid), :q, :p)""")
                .param("o", order).param("v", line.variant()).param("d", line.design())
                .param("q", line.quantity()).param("p", line.price()).update();
            jdbc.sql("""
                    INSERT INTO stock_reservations (order_id, variant_id, quantity, expires_at)
                    VALUES (:o, :v, :q, now() + interval '10 minutes')""")
                .param("o", order).param("v", line.variant()).param("q", line.quantity()).update();
        }
        history(order, "PENDING_PAYMENT");
        return get(user, order);
    }

    @Transactional
    public Map<String, Object> pay(UUID user, long order) {
        var status = jdbc.sql("SELECT status FROM orders WHERE id = :id AND user_id = :user FOR UPDATE")
            .param("id", order).param("user", user).query(String.class).optional()
            .orElseThrow(this::notFound);
        if (status.equals("PAID")) {
            return get(user, order);
        }
        if (!status.equals("PENDING_PAYMENT")) {
            throw conflict("This order can no longer be paid");
        }

        var lines = jdbc.sql("SELECT variant_id, design_id, quantity, unit_price_paise FROM order_items WHERE order_id = :id ORDER BY variant_id")
            .param("id", order)
            .query((rs, n) -> new Line(rs.getObject("variant_id", UUID.class), rs.getObject("design_id", UUID.class),
                rs.getInt("quantity"), rs.getInt("unit_price_paise")))
            .list();
        lines.forEach(l -> lockStock(l.variant()));

        // Checked after taking the locks, against the real current time
        int live = jdbc.sql("SELECT count(*) FROM stock_reservations WHERE order_id = :id AND expires_at > clock_timestamp()")
            .param("id", order).query(Integer.class).single();
        if (live < lines.size()) {
            throw conflict("The reservation expired. Please check out again");
        }

        for (var line : lines) {
            jdbc.sql("UPDATE product_variants SET stock = stock - :q WHERE id = :v")
                .param("q", line.quantity()).param("v", line.variant()).update();
            jdbc.sql("""
                    DELETE FROM cart_items WHERE variant_id = :v AND design_id IS NOT DISTINCT FROM CAST(:d AS uuid)
                    AND cart_id IN (SELECT id FROM carts WHERE user_id = :user)""")
                .param("v", line.variant()).param("d", line.design()).param("user", user).update();
        }
        jdbc.sql("DELETE FROM stock_reservations WHERE order_id = :id").param("id", order).update();
        jdbc.sql("UPDATE orders SET status = 'PAID' WHERE id = :id").param("id", order).update();
        history(order, "PAID");
        return get(user, order);
    }

    public List<Map<String, Object>> list(UUID user) {
        return jdbc.sql("SELECT id, status, total_paise, created_at FROM orders WHERE user_id = :user ORDER BY id DESC LIMIT 50")
            .param("user", user).query().listOfRows();
    }

    public Map<String, Object> get(UUID user, long order) {
        var rows = jdbc.sql("""
                SELECT id, status, total_paise, created_at,
                       (SELECT min(expires_at) FROM stock_reservations r WHERE r.order_id = o.id) AS expires_at
                FROM orders o WHERE id = :id AND user_id = :user""")
            .param("id", order).param("user", user).query().listOfRows();
        if (rows.isEmpty()) {
            throw notFound();
        }
        var result = new HashMap<>(rows.getFirst());
        result.put("items", jdbc.sql("""
                SELECT oi.id, p.name, v.size, v.colour, oi.quantity, oi.unit_price_paise,
                       d.design->>'name' AS custom_name, d.design->>'number' AS custom_number
                FROM order_items oi
                JOIN product_variants v ON v.id = oi.variant_id
                JOIN products p ON p.id = v.product_id
                LEFT JOIN designs d ON d.id = oi.design_id
                WHERE oi.order_id = :id ORDER BY p.name""")
            .param("id", order).query().listOfRows());
        return result;
    }

    @Transactional
    public int expireUnpaid() {
        return jdbc.sql("""
                WITH old AS (UPDATE orders o SET status = 'EXPIRED'
                             WHERE o.status = 'PENDING_PAYMENT' AND NOT EXISTS
                               (SELECT 1 FROM stock_reservations r WHERE r.order_id = o.id AND r.expires_at > now())
                             RETURNING o.id),
                     freed AS (DELETE FROM stock_reservations WHERE order_id IN (SELECT id FROM old))
                INSERT INTO order_status_history (order_id, status) SELECT id, 'EXPIRED' FROM old""")
            .update();
    }

    private int lockStock(UUID variant) {
        return jdbc.sql("SELECT stock FROM product_variants WHERE id = :id FOR UPDATE")
            .param("id", variant).query(Integer.class).single();
    }

    private void history(long order, String status) {
        jdbc.sql("INSERT INTO order_status_history (order_id, status) VALUES (:id, :status)")
            .param("id", order).param("status", status).update();
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found");
    }
}
