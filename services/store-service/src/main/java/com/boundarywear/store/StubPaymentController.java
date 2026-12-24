package com.boundarywear.store;

import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/* Pretend payment. It exists only when app.payments.stub=true. Never enable it on a real store. */
@RestController
@ConditionalOnProperty(name = "app.payments.stub", havingValue = "true")
class StubPaymentController {
    private final OrderService orders;

    StubPaymentController(OrderService orders) {
        this.orders = orders;
    }

    @PostMapping("/api/v1/payments/stub/{orderId}")
    Map<String, Object> pay(@AuthenticationPrincipal Jwt jwt, @PathVariable long orderId) {
        return orders.pay(UUID.fromString(jwt.getSubject()), orderId);
    }
}
