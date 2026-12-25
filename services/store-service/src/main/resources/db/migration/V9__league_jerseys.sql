-- One home jersey per T20 League team, sold with the buyer's name and number.
ALTER TABLE products ADD COLUMN league_team_code TEXT UNIQUE REFERENCES league_teams(code);

INSERT INTO products (name, description, category_code, price_paise, customisable, league_team_code)
SELECT name || ' Jersey', 'Home jersey of ' || name || ' with your name and number', 'jersey', 149900, true, code
FROM league_teams;

INSERT INTO product_variants (product_id, size, colour, stock)
SELECT p.id, s.size, 'home', 25
FROM products p CROSS JOIN (VALUES ('S'), ('M'), ('L'), ('XL'), ('XXL')) AS s(size)
WHERE p.league_team_code IS NOT NULL;
