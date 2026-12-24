package com.boundarywear.store;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    record Register(@NotBlank @Email String email, @NotBlank @Size(min = 8, max = 72) String password,
                    @NotBlank String name) {}

    record Login(@NotBlank String email, @NotBlank @Size(max = 72) String password) {}

    record Token(String token) {}

    private final JdbcClient jdbc;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwts;

    AuthController(JdbcClient jdbc, PasswordEncoder passwords, JwtEncoder jwts) {
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.jwts = jwts;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    Token register(@Valid @RequestBody Register body) {
        try {
            var user = jdbc.sql("INSERT INTO users (email, password_hash, name) VALUES (:email, :hash, :name) RETURNING id, role")
                .param("email", body.email().trim().toLowerCase())
                .param("hash", passwords.encode(body.password()))
                .param("name", body.name().trim())
                .query().singleRow();
            return token(user);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
    }

    @PostMapping("/login")
    Token login(@Valid @RequestBody Login body) {
        var rows = jdbc.sql("SELECT id, role, password_hash FROM users WHERE lower(email) = :email")
            .param("email", body.email().trim().toLowerCase())
            .query().listOfRows();
        if (rows.isEmpty() || !passwords.matches(body.password(), (String) rows.getFirst().get("password_hash"))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        }
        return token(rows.getFirst());
    }

    @GetMapping("/me")
    Map<String, String> me(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("id", jwt.getSubject(), "role", jwt.getClaimAsString("role"));
    }

    private Token token(Map<String, Object> user) {
        var now = Instant.now();
        var claims = JwtClaimsSet.builder()
            .issuer("boundary-wear")
            .subject(user.get("id").toString())
            .claim("role", user.get("role"))
            .issuedAt(now)
            .expiresAt(now.plus(Duration.ofHours(1)))
            .build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        return new Token(jwts.encode(JwtEncoderParameters.from(header, claims)).getTokenValue());
    }
}
