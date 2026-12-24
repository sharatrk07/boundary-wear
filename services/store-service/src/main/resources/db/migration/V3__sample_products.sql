INSERT INTO products (name, description, category_code, team_code, anime_theme, price_paise, customisable) VALUES
 ('Kitsune Home Jersey','Fox spirit team jersey','jersey','kitsune','spirit fox',149900,true),
 ('Ronin Home Jersey','Wandering samurai team jersey','jersey','ronin','samurai',149900,true),
 ('Shinobi Night Tee','Ninja batter graphic tee','tee','shinobi','ninja',69900,false),
 ('Kitsune Swing Tee','Manga panel cover drive tee','tee','kitsune','spirit fox',59900,false),
 ('Mecha Power Hoodie','Giant robot hoodie','hoodie','mecha','mecha',199900,false),
 ('Oni Smash Hoodie','Horned demon hoodie','hoodie','oni','oni',179900,false),
 ('Sakura Match Shorts','Cherry blossom team shorts','shorts','sakura','sakura',79900,false),
 ('Ronin Blade Bat','Samurai sticker bat','bat','ronin','samurai',249900,false);
INSERT INTO product_variants (product_id, size, colour, fit, stock)
SELECT p.id, s.size, t.colour, CASE WHEN p.category_code = 'hoodie' THEN 'oversized' ELSE 'regular' END, 10
FROM products p
JOIN (VALUES ('jersey','orange'),('tee','black'),('hoodie','black'),('shorts','pink'),('bat','natural')) AS t(cat, colour)
  ON t.cat = p.category_code
JOIN (VALUES ('S'),('M'),('L'),('XL'),('SH')) AS s(size)
  ON (s.size = 'SH') = (p.category_code = 'bat');
