-- T20 League players: fairer skin tones.
UPDATE league_players SET skin_colour = CASE team_code
  WHEN 'blaze' THEN '#cd8f62' WHEN 'tide' THEN '#d9a076' WHEN 'thunder' THEN '#c2845a'
  WHEN 'cobras' THEN '#d2966a' WHEN 'falcons' THEN '#dea77c' WHEN 'comets' THEN '#c88b60'
  WHEN 'storm' THEN '#cc9066' WHEN 'arrows' THEN '#e0ab82' WHEN 'lancers' THEN '#bd8056'
  WHEN 'mustangs' THEN '#d59c70' ELSE skin_colour END;
