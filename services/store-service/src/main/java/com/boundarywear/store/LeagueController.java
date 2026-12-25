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

    /** Every team with its squad, using two queries rather than one per team. */
    @GetMapping
    List<Map<String, Object>> league() {
        var squads = jdbc.sql("SELECT * FROM league_players ORDER BY team_code, position")
            .query().listOfRows().stream()
            .collect(Collectors.groupingBy(p -> (String) p.get("team_code")));
        var teams = jdbc.sql("SELECT * FROM league_teams ORDER BY position").query().listOfRows();
        teams.forEach(t -> t.put("players", squads.getOrDefault((String) t.get("code"), List.of())));
        return teams;
    }
}
