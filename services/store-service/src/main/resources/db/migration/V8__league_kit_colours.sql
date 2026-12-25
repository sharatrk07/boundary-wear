-- Kit colours per team: a second shade for gradients, trim, sleeves, collar and lettering.
ALTER TABLE league_teams
  ADD COLUMN second_colour TEXT,
  ADD COLUMN trim_colour TEXT,
  ADD COLUMN sleeve_colour TEXT,
  ADD COLUMN collar_colour TEXT,
  ADD COLUMN ink_colour TEXT;

UPDATE league_teams t SET
  primary_colour = c.main, second_colour = c.fade, dark_colour = c.dark, trim_colour = c.trim,
  sleeve_colour = c.sleeve, collar_colour = c.collar, ink_colour = c.ink, accent_colour = c.accent
FROM (VALUES
  ('blaze',    '#151f4d', '#c8102e', '#0e1433', '#d4af37', '#151f4d', '#d4af37', '#ffffff', '#f0c75e'),
  ('tide',     '#0b4ea2', '#0a3f85', '#072f66', '#d4af37', '#0b4ea2', '#d4af37', '#ffffff', '#e9c46a'),
  ('thunder',  '#ffd21f', '#ffc20a', '#0b3a82', '#0b4ea2', '#ffd21f', '#0b4ea2', '#0b2f6b', '#ffd21f'),
  ('cobras',   '#46217f', '#33165f', '#24104a', '#d4af37', '#46217f', '#d4af37', '#ffffff', '#f0c75e'),
  ('falcons',  '#1c4fc4', '#12307a', '#0c1f55', '#d7263d', '#1c4fc4', '#ffd23f', '#ffffff', '#ffd23f'),
  ('comets',   '#ff6b14', '#f25c05', '#141414', '#141414', '#141414', '#141414', '#ffffff', '#ff8a3d'),
  ('storm',    '#16235a', '#e5247e', '#101a45', '#ff4fa3', '#16235a', '#ff4fa3', '#ffffff', '#ff7ab8'),
  ('arrows',   '#14213d', '#14213d', '#0b142a', '#d4af37', '#14213d', '#d4af37', '#ffffff', '#e9c46a'),
  ('lancers',  '#1e4fbf', '#173f99', '#0f2a6b', '#d62839', '#d62839', '#d9dee8', '#ffffff', '#dfe6f5'),
  ('mustangs', '#d71920', '#b80f16', '#7d0b10', '#1d4ed8', '#1d4ed8', '#1d4ed8', '#ffffff', '#ffc2c2')
) AS c(code, main, fade, dark, trim, sleeve, collar, ink, accent)
WHERE t.code = c.code;

ALTER TABLE league_teams
  ALTER COLUMN second_colour SET NOT NULL,
  ALTER COLUMN trim_colour SET NOT NULL,
  ALTER COLUMN sleeve_colour SET NOT NULL,
  ALTER COLUMN collar_colour SET NOT NULL,
  ALTER COLUMN ink_colour SET NOT NULL;
