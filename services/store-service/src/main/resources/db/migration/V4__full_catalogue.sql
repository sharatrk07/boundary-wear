INSERT INTO products (name, description, category_code, team_code, anime_theme, price_paise, customisable) VALUES
 ('Shinobi Home Jersey','Shinobi Shadows match jersey with the team crest','jersey','shinobi','ninja',139900,true),
 ('Mecha Home Jersey','Mecha Mavericks match jersey with the team crest','jersey','mecha','mecha',159900,true),
 ('Oni Home Jersey','Oni Outlaws match jersey with the team crest','jersey','oni','oni',149900,true),
 ('Sakura Home Jersey','Sakura Sixers match jersey with the team crest','jersey','sakura','sakura',129900,true),
 ('Ronin Crest Tee','Soft cotton tee with the Ronin Royals crest','tee','ronin','samurai',69900,false),
 ('Mecha Crest Tee','Soft cotton tee with the Mecha Mavericks crest','tee','mecha','mecha',79900,false),
 ('Oni Crest Tee','Soft cotton tee with the Oni Outlaws crest','tee','oni','oni',64900,false),
 ('Sakura Crest Tee','Soft cotton tee with the Sakura Sixers crest','tee','sakura','sakura',59900,false),
 ('Kitsune Dugout Hoodie','Oversized Kitsune Strikers hoodie for cold evenings','hoodie','kitsune','spirit fox',219900,false),
 ('Ronin Dugout Hoodie','Oversized Ronin Royals hoodie for cold evenings','hoodie','ronin','samurai',229900,false),
 ('Shinobi Dugout Hoodie','Oversized Shinobi Shadows hoodie for cold evenings','hoodie','shinobi','ninja',209900,false),
 ('Sakura Dugout Hoodie','Oversized Sakura Sixers hoodie for cold evenings','hoodie','sakura','sakura',239900,false),
 ('Kitsune Training Shorts','Light Kitsune Strikers shorts for nets and match days','shorts','kitsune','spirit fox',89900,false),
 ('Ronin Training Shorts','Light Ronin Royals shorts for nets and match days','shorts','ronin','samurai',84900,false),
 ('Shinobi Training Shorts','Light Shinobi Shadows shorts for nets and match days','shorts','shinobi','ninja',84900,false),
 ('Mecha Training Shorts','Light Mecha Mavericks shorts for nets and match days','shorts','mecha','mecha',99900,false),
 ('Oni Training Shorts','Light Oni Outlaws shorts for nets and match days','shorts','oni','oni',89900,false),
 ('Kitsune Flame Bat','Fox crest sticker bat','bat','kitsune','spirit fox',229900,false),
 ('Mecha Core Bat','Robot crest sticker bat','bat','mecha','mecha',269900,false),
 ('Shinobi Stealth Cap','Adjustable cap with the shuriken crest','accessory','shinobi','ninja',49900,false),
 ('Oni Horn Cap','Adjustable cap with the demon crest','accessory','oni','oni',54900,false),
 ('Sakura Wristbands','Pair of blossom crest sweatbands','accessory','sakura','sakura',29900,false);

-- Variants take the team colour (ids stay the same, so carts and orders are unaffected)
UPDATE product_variants v SET colour = CASE p.team_code WHEN 'kitsune' THEN 'orange' WHEN 'ronin' THEN 'red' WHEN 'shinobi' THEN 'black' WHEN 'mecha' THEN 'silver' WHEN 'oni' THEN 'red' WHEN 'sakura' THEN 'pink' END
FROM products p WHERE p.id = v.product_id AND p.category_code <> 'bat';

-- Add every missing size. Stock varies (some sold out, some low); existing stock is kept.
INSERT INTO product_variants (product_id, size, colour, fit, stock)
SELECT p.id, s.size,
  CASE WHEN p.category_code = 'bat' THEN 'natural' ELSE CASE p.team_code WHEN 'kitsune' THEN 'orange' WHEN 'ronin' THEN 'red' WHEN 'shinobi' THEN 'black' WHEN 'mecha' THEN 'silver' WHEN 'oni' THEN 'red' WHEN 'sakura' THEN 'pink' END END,
  CASE WHEN p.category_code = 'hoodie' THEN 'oversized' ELSE 'regular' END,
  CASE abs(hashtext(p.name || s.size) % 10) WHEN 0 THEN 0 WHEN 1 THEN 2
       ELSE 5 + abs(hashtext(s.size || p.name) % 30) END
FROM products p
JOIN (VALUES ('jersey','S'),('jersey','M'),('jersey','L'),('jersey','XL'),('jersey','XXL'),
             ('tee','S'),('tee','M'),('tee','L'),('tee','XL'),('tee','XXL'),
             ('hoodie','S'),('hoodie','M'),('hoodie','L'),('hoodie','XL'),('hoodie','XXL'),
             ('shorts','S'),('shorts','M'),('shorts','L'),('shorts','XL'),('shorts','XXL'),
             ('bat','SH'),('bat','LH'),('accessory','ONE')) AS s(category, size)
  ON s.category = p.category_code
ON CONFLICT (product_id, size, colour, fit) DO NOTHING;

INSERT INTO product_images (product_id, url)
SELECT p.id, i.url FROM products p
JOIN (VALUES
 ('Shinobi Home Jersey','/art/shinobi-jersey.svg'),
 ('Mecha Home Jersey','/art/mecha-jersey.svg'),
 ('Oni Home Jersey','/art/oni-jersey.svg'),
 ('Sakura Home Jersey','/art/sakura-jersey.svg'),
 ('Ronin Crest Tee','/art/ronin-tee.svg'),
 ('Mecha Crest Tee','/art/mecha-tee.svg'),
 ('Oni Crest Tee','/art/oni-tee.svg'),
 ('Sakura Crest Tee','/art/sakura-tee.svg'),
 ('Kitsune Dugout Hoodie','/art/kitsune-hoodie.svg'),
 ('Ronin Dugout Hoodie','/art/ronin-hoodie.svg'),
 ('Shinobi Dugout Hoodie','/art/shinobi-hoodie.svg'),
 ('Sakura Dugout Hoodie','/art/sakura-hoodie.svg'),
 ('Kitsune Training Shorts','/art/kitsune-shorts.svg'),
 ('Ronin Training Shorts','/art/ronin-shorts.svg'),
 ('Shinobi Training Shorts','/art/shinobi-shorts.svg'),
 ('Mecha Training Shorts','/art/mecha-shorts.svg'),
 ('Oni Training Shorts','/art/oni-shorts.svg'),
 ('Kitsune Flame Bat','/art/kitsune-bat.svg'),
 ('Mecha Core Bat','/art/mecha-bat.svg'),
 ('Shinobi Stealth Cap','/art/shinobi-cap.svg'),
 ('Oni Horn Cap','/art/oni-cap.svg'),
 ('Sakura Wristbands','/art/sakura-band.svg'),
 ('Kitsune Home Jersey','/art/kitsune-jersey.svg'),
 ('Ronin Home Jersey','/art/ronin-jersey.svg'),
 ('Shinobi Night Tee','/art/shinobi-tee.svg'),
 ('Kitsune Swing Tee','/art/kitsune-tee.svg'),
 ('Mecha Power Hoodie','/art/mecha-hoodie.svg'),
 ('Oni Smash Hoodie','/art/oni-hoodie.svg'),
 ('Sakura Match Shorts','/art/sakura-shorts.svg'),
 ('Ronin Blade Bat','/art/ronin-bat.svg')
) AS i(name, url) ON i.name = p.name;
