-- Anime store: Night and Comic Panel jersey editions for the six anime teams.
INSERT INTO products (name, description, category_code, team_code, anime_theme, price_paise, customisable) VALUES
 ('Kitsune Night Jersey','Dark floodlight-match jersey of the Kitsune Strikers','jersey','kitsune','spirit fox',159900,true),
 ('Kitsune Comic Panel Jersey','Manga panel edition jersey of the Kitsune Strikers','jersey','kitsune','spirit fox',169900,true),
 ('Ronin Night Jersey','Dark floodlight-match jersey of the Ronin Royals','jersey','ronin','samurai',169900,true),
 ('Ronin Comic Panel Jersey','Manga panel edition jersey of the Ronin Royals','jersey','ronin','samurai',179900,true),
 ('Shinobi Night Jersey','Dark floodlight-match jersey of the Shinobi Shadows','jersey','shinobi','ninja',179900,true),
 ('Shinobi Comic Panel Jersey','Manga panel edition jersey of the Shinobi Shadows','jersey','shinobi','ninja',189900,true),
 ('Mecha Night Jersey','Dark floodlight-match jersey of the Mecha Mavericks','jersey','mecha','mecha',159900,true),
 ('Mecha Comic Panel Jersey','Manga panel edition jersey of the Mecha Mavericks','jersey','mecha','mecha',169900,true),
 ('Oni Night Jersey','Dark floodlight-match jersey of the Oni Outlaws','jersey','oni','oni',169900,true),
 ('Oni Comic Panel Jersey','Manga panel edition jersey of the Oni Outlaws','jersey','oni','oni',179900,true),
 ('Sakura Night Jersey','Dark floodlight-match jersey of the Sakura Sixers','jersey','sakura','sakura',179900,true),
 ('Sakura Comic Panel Jersey','Manga panel edition jersey of the Sakura Sixers','jersey','sakura','sakura',189900,true);

INSERT INTO product_variants (product_id, size, colour, fit, stock)
SELECT p.id, s.size, c.colour, 'regular',
  CASE abs(hashtext(p.name || s.size) % 10) WHEN 0 THEN 0 WHEN 1 THEN 2
       ELSE 5 + abs(hashtext(s.size || p.name) % 30) END
FROM products p
JOIN (VALUES
 ('Kitsune Night Jersey','black'),
 ('Kitsune Comic Panel Jersey','orange'),
 ('Ronin Night Jersey','black'),
 ('Ronin Comic Panel Jersey','red'),
 ('Shinobi Night Jersey','black'),
 ('Shinobi Comic Panel Jersey','black'),
 ('Mecha Night Jersey','black'),
 ('Mecha Comic Panel Jersey','silver'),
 ('Oni Night Jersey','black'),
 ('Oni Comic Panel Jersey','red'),
 ('Sakura Night Jersey','black'),
 ('Sakura Comic Panel Jersey','pink')
) AS c(name, colour) ON c.name = p.name
CROSS JOIN (VALUES ('S'),('M'),('L'),('XL'),('XXL')) AS s(size);

INSERT INTO product_images (product_id, url, position)
SELECT p.id, i.url, i.position FROM products p
JOIN (VALUES
 ('Kitsune Night Jersey','/art/kitsune-night.svg',0),
 ('Kitsune Night Jersey','/art/kitsune-night-back.svg',1),
 ('Kitsune Comic Panel Jersey','/art/kitsune-comic.svg',0),
 ('Kitsune Comic Panel Jersey','/art/kitsune-comic-back.svg',1),
 ('Ronin Night Jersey','/art/ronin-night.svg',0),
 ('Ronin Night Jersey','/art/ronin-night-back.svg',1),
 ('Ronin Comic Panel Jersey','/art/ronin-comic.svg',0),
 ('Ronin Comic Panel Jersey','/art/ronin-comic-back.svg',1),
 ('Shinobi Night Jersey','/art/shinobi-night.svg',0),
 ('Shinobi Night Jersey','/art/shinobi-night-back.svg',1),
 ('Shinobi Comic Panel Jersey','/art/shinobi-comic.svg',0),
 ('Shinobi Comic Panel Jersey','/art/shinobi-comic-back.svg',1),
 ('Mecha Night Jersey','/art/mecha-night.svg',0),
 ('Mecha Night Jersey','/art/mecha-night-back.svg',1),
 ('Mecha Comic Panel Jersey','/art/mecha-comic.svg',0),
 ('Mecha Comic Panel Jersey','/art/mecha-comic-back.svg',1),
 ('Oni Night Jersey','/art/oni-night.svg',0),
 ('Oni Night Jersey','/art/oni-night-back.svg',1),
 ('Oni Comic Panel Jersey','/art/oni-comic.svg',0),
 ('Oni Comic Panel Jersey','/art/oni-comic-back.svg',1),
 ('Sakura Night Jersey','/art/sakura-night.svg',0),
 ('Sakura Night Jersey','/art/sakura-night-back.svg',1),
 ('Sakura Comic Panel Jersey','/art/sakura-comic.svg',0),
 ('Sakura Comic Panel Jersey','/art/sakura-comic-back.svg',1)
) AS i(name, url, position) ON i.name = p.name;
