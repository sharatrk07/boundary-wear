package com.boundarywear.store;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/league")
class LeagueController {
    private final JdbcClient jdbc;

    LeagueController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Every team with its player and jersey, using three queries rather than several per team. */
    @GetMapping
    List<Map<String, Object>> league() {
        var squads = jdbc.sql("SELECT * FROM league_players ORDER BY team_code, position")
            .query().listOfRows().stream()
            .collect(Collectors.groupingBy(p -> (String) p.get("team_code")));
        var sizes = jdbc.sql("""
                SELECT p.league_team_code, p.price_paise, v.id, v.size, v.stock
                FROM products p JOIN product_variants v ON v.product_id = p.id
                WHERE p.league_team_code IS NOT NULL AND p.active
                ORDER BY array_position(ARRAY['S','M','L','XL','XXL'], v.size)""")
            .query().listOfRows().stream()
            .collect(Collectors.groupingBy(v -> (String) v.get("league_team_code")));
        var teams = jdbc.sql("SELECT * FROM league_teams ORDER BY position").query().listOfRows();
        teams.forEach(t -> t.put("players", squads.getOrDefault((String) t.get("code"), List.of())));
        teams.forEach(t -> t.put("sizes", sizes.getOrDefault((String) t.get("code"), List.of())));
        return teams;
    }
}
