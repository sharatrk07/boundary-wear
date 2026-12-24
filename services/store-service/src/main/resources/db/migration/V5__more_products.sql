INSERT INTO products (name, description, category_code, team_code, anime_theme, price_paise, customisable) VALUES
 ('Kitsune Away Jersey','Light away-day jersey of the Kitsune Strikers','jersey','kitsune','spirit fox',139900,true),
 ('Kitsune Manga Panel Tee','Comic panel six-hitting tee for Kitsune Strikers fans','tee','kitsune','spirit fox',74900,false),
 ('Kitsune Track Jacket','Zip warm-up jacket in Kitsune Strikers colours','hoodie','kitsune','spirit fox',229900,false),
 ('Ronin Away Jersey','Light away-day jersey of the Ronin Royals','jersey','ronin','samurai',149900,true),
 ('Ronin Manga Panel Tee','Comic panel six-hitting tee for Ronin Royals fans','tee','ronin','samurai',79900,false),
 ('Ronin Track Jacket','Zip warm-up jacket in Ronin Royals colours','hoodie','ronin','samurai',239900,false),
 ('Shinobi Away Jersey','Light away-day jersey of the Shinobi Shadows','jersey','shinobi','ninja',159900,true),
 ('Shinobi Manga Panel Tee','Comic panel six-hitting tee for Shinobi Shadows fans','tee','shinobi','ninja',84900,false),
 ('Shinobi Track Jacket','Zip warm-up jacket in Shinobi Shadows colours','hoodie','shinobi','ninja',249900,false),
 ('Mecha Away Jersey','Light away-day jersey of the Mecha Mavericks','jersey','mecha','mecha',139900,true),
 ('Mecha Manga Panel Tee','Comic panel six-hitting tee for Mecha Mavericks fans','tee','mecha','mecha',74900,false),
 ('Mecha Track Jacket','Zip warm-up jacket in Mecha Mavericks colours','hoodie','mecha','mecha',229900,false),
 ('Oni Away Jersey','Light away-day jersey of the Oni Outlaws','jersey','oni','oni',149900,true),
 ('Oni Manga Panel Tee','Comic panel six-hitting tee for Oni Outlaws fans','tee','oni','oni',79900,false),
 ('Oni Track Jacket','Zip warm-up jacket in Oni Outlaws colours','hoodie','oni','oni',239900,false),
 ('Sakura Away Jersey','Light away-day jersey of the Sakura Sixers','jersey','sakura','sakura',159900,true),
 ('Sakura Manga Panel Tee','Comic panel six-hitting tee for Sakura Sixers fans','tee','sakura','sakura',84900,false),
 ('Sakura Track Jacket','Zip warm-up jacket in Sakura Sixers colours','hoodie','sakura','sakura',249900,false),
 ('Shinobi Edge Bat','Shinobi Shadows sticker bat','bat','shinobi','ninja',239900,false),
 ('Oni Edge Bat','Oni Outlaws sticker bat','bat','oni','oni',239900,false),
 ('Sakura Edge Bat','Sakura Sixers sticker bat','bat','sakura','sakura',239900,false),
 ('Kitsune Club Cap','Adjustable cap with the Kitsune Strikers crest','accessory','kitsune','spirit fox',49900,false),
 ('Ronin Club Cap','Adjustable cap with the Ronin Royals crest','accessory','ronin','samurai',49900,false),
 ('Mecha Club Cap','Adjustable cap with the Mecha Mavericks crest','accessory','mecha','mecha',49900,false),
 ('Sakura Club Cap','Adjustable cap with the Sakura Sixers crest','accessory','sakura','sakura',49900,false),
 ('Kitsune Sweatbands','Pair of Kitsune Strikers crest wristbands','accessory','kitsune','spirit fox',29900,false),
 ('Ronin Sweatbands','Pair of Ronin Royals crest wristbands','accessory','ronin','samurai',29900,false),
 ('Shinobi Sweatbands','Pair of Shinobi Shadows crest wristbands','accessory','shinobi','ninja',29900,false),
 ('Mecha Sweatbands','Pair of Mecha Mavericks crest wristbands','accessory','mecha','mecha',29900,false),
 ('Oni Sweatbands','Pair of Oni Outlaws crest wristbands','accessory','oni','oni',29900,false);

INSERT INTO product_variants (product_id, size, colour, fit, stock)
SELECT p.id, s.size,
  CASE WHEN p.category_code = 'bat' THEN 'natural' WHEN p.name LIKE '%Away Jersey' THEN 'white'
       ELSE CASE p.team_code WHEN 'kitsune' THEN 'orange' WHEN 'shinobi' THEN 'black' WHEN 'mecha' THEN 'silver'
                             WHEN 'sakura' THEN 'pink' ELSE 'red' END END,
  CASE WHEN p.category_code = 'hoodie' THEN 'oversized' ELSE 'regular' END,
  CASE abs(hashtext(p.name || s.size) % 10) WHEN 0 THEN 0 WHEN 1 THEN 2
       ELSE 5 + abs(hashtext(s.size || p.name) % 30) END
FROM products p
JOIN (VALUES ('jersey','S'),('jersey','M'),('jersey','L'),('jersey','XL'),('jersey','XXL'),
             ('tee','S'),('tee','M'),('tee','L'),('tee','XL'),('tee','XXL'),
             ('hoodie','S'),('hoodie','M'),('hoodie','L'),('hoodie','XL'),('hoodie','XXL'),
             ('bat','SH'),('bat','LH'),('accessory','ONE')) AS s(category, size)
  ON s.category = p.category_code
WHERE p.name IN ('Kitsune Away Jersey','Kitsune Manga Panel Tee','Kitsune Track Jacket','Ronin Away Jersey','Ronin Manga Panel Tee','Ronin Track Jacket','Shinobi Away Jersey','Shinobi Manga Panel Tee','Shinobi Track Jacket','Mecha Away Jersey','Mecha Manga Panel Tee','Mecha Track Jacket','Oni Away Jersey','Oni Manga Panel Tee','Oni Track Jacket','Sakura Away Jersey','Sakura Manga Panel Tee','Sakura Track Jacket','Shinobi Edge Bat','Oni Edge Bat','Sakura Edge Bat','Kitsune Club Cap','Ronin Club Cap','Mecha Club Cap','Sakura Club Cap','Kitsune Sweatbands','Ronin Sweatbands','Shinobi Sweatbands','Mecha Sweatbands','Oni Sweatbands');

INSERT INTO product_images (product_id, url, position)
SELECT p.id, i.url, i.position FROM products p
JOIN (VALUES
 ('Kitsune Away Jersey','/art/kitsune-away.svg',0),
 ('Kitsune Manga Panel Tee','/art/kitsune-manga.svg',0),
 ('Kitsune Track Jacket','/art/kitsune-jacket.svg',0),
 ('Ronin Away Jersey','/art/ronin-away.svg',0),
 ('Ronin Manga Panel Tee','/art/ronin-manga.svg',0),
 ('Ronin Track Jacket','/art/ronin-jacket.svg',0),
 ('Shinobi Away Jersey','/art/shinobi-away.svg',0),
 ('Shinobi Manga Panel Tee','/art/shinobi-manga.svg',0),
 ('Shinobi Track Jacket','/art/shinobi-jacket.svg',0),
 ('Mecha Away Jersey','/art/mecha-away.svg',0),
 ('Mecha Manga Panel Tee','/art/mecha-manga.svg',0),
 ('Mecha Track Jacket','/art/mecha-jacket.svg',0),
 ('Oni Away Jersey','/art/oni-away.svg',0),
 ('Oni Manga Panel Tee','/art/oni-manga.svg',0),
 ('Oni Track Jacket','/art/oni-jacket.svg',0),
 ('Sakura Away Jersey','/art/sakura-away.svg',0),
 ('Sakura Manga Panel Tee','/art/sakura-manga.svg',0),
 ('Sakura Track Jacket','/art/sakura-jacket.svg',0),
 ('Shinobi Edge Bat','/art/shinobi-bat.svg',0),
 ('Oni Edge Bat','/art/oni-bat.svg',0),
 ('Sakura Edge Bat','/art/sakura-bat.svg',0),
 ('Kitsune Club Cap','/art/kitsune-cap.svg',0),
 ('Ronin Club Cap','/art/ronin-cap.svg',0),
 ('Mecha Club Cap','/art/mecha-cap.svg',0),
 ('Sakura Club Cap','/art/sakura-cap.svg',0),
 ('Kitsune Sweatbands','/art/kitsune-band.svg',0),
 ('Ronin Sweatbands','/art/ronin-band.svg',0),
 ('Shinobi Sweatbands','/art/shinobi-band.svg',0),
 ('Mecha Sweatbands','/art/mecha-band.svg',0),
 ('Oni Sweatbands','/art/oni-band.svg',0),
 ('Kitsune Home Jersey','/art/kitsune-jersey-back.svg',1),
 ('Kitsune Away Jersey','/art/kitsune-away-back.svg',1),
 ('Ronin Home Jersey','/art/ronin-jersey-back.svg',1),
 ('Ronin Away Jersey','/art/ronin-away-back.svg',1),
 ('Shinobi Home Jersey','/art/shinobi-jersey-back.svg',1),
 ('Shinobi Away Jersey','/art/shinobi-away-back.svg',1),
 ('Mecha Home Jersey','/art/mecha-jersey-back.svg',1),
 ('Mecha Away Jersey','/art/mecha-away-back.svg',1),
 ('Oni Home Jersey','/art/oni-jersey-back.svg',1),
 ('Oni Away Jersey','/art/oni-away-back.svg',1),
 ('Sakura Home Jersey','/art/sakura-jersey-back.svg',1),
 ('Sakura Away Jersey','/art/sakura-away-back.svg',1)
) AS i(name, url, position) ON i.name = p.name;
