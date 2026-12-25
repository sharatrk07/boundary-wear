-- T20 League 3D players: each captain has his own skin tone.
UPDATE league_players SET skin_colour = CASE team_code
  WHEN 'blaze' THEN '#a96f49' WHEN 'tide' THEN '#c08a62' WHEN 'thunder' THEN '#8a5536'
  WHEN 'cobras' THEN '#b57c55' WHEN 'falcons' THEN '#cd9870' WHEN 'comets' THEN '#9a603f'
  WHEN 'storm' THEN '#b8845a' WHEN 'arrows' THEN '#d4a27c' WHEN 'lancers' THEN '#7c4b31'
  WHEN 'mustangs' THEN '#c79068' ELSE skin_colour END;
