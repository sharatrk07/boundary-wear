-- T20 League: each team is now represented by one player, its captain.
DELETE FROM league_players WHERE position > 0;
