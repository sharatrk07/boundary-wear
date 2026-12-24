package com.boundarywear.store;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
class OrderController {
    record Checkout(@NotNull UUID addressId) {}

    private final OrderService orders;

    OrderController(OrderService orders) {
        this.orders = orders;
    }

    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> checkout(@AuthenticationPrincipal Jwt jwt,
                                 @RequestHeader("Idempotency-Key") String key,
                                 @Valid @RequestBody Checkout body) {
        if (key.isBlank() || key.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bad Idempotency-Key");
        }
        return orders.checkout(user(jwt), body.addressId(), key);
    }

    @GetMapping("/orders")
    List<Map<String, Object>> list(@AuthenticationPrincipal Jwt jwt) {
        return orders.list(user(jwt));
    }

    @GetMapping("/orders/{id}")
    Map<String, Object> get(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return orders.get(user(jwt), id);
    }

    private static UUID user(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
