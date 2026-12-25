package com.boundarywear.store;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/products")
class ProductController {
    record Filter(String category, String team, String animeTheme, String colour, String size,
                  String fit, Integer minPrice, Integer maxPrice, String q, String sort,
                  Integer page, Integer pageSize) {}

    record ProductPage(List<Map<String, Object>> items, int page, int pageSize, long total) {}

    private static final String COLUMNS =
        "p.id, p.name, p.category_code, p.team_code, p.anime_theme, p.price_paise, p.customisable, "
        + "(SELECT i.url FROM product_images i WHERE i.product_id = p.id ORDER BY i.position LIMIT 1) AS image_url";

    private final JdbcClient jdbc;

    ProductController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    ProductPage list(Filter f) {
        var where = new StringBuilder(" WHERE p.active AND p.league_team_code IS NULL");
        Map<String, Object> params = new HashMap<>();
        add(where, params, " AND p.category_code = :category", "category", f.category());
        add(where, params, " AND p.team_code = :team", "team", f.team());
        add(where, params, " AND p.anime_theme = :theme", "theme", f.animeTheme());
        add(where, params, " AND p.price_paise >= :min", "min",
            f.minPrice() == null ? null : f.minPrice() * 100L);
        add(where, params, " AND p.price_paise <= :max", "max",
            f.maxPrice() == null ? null : f.maxPrice() * 100L);
        add(where, params, " AND p.search @@ websearch_to_tsquery('english', :q)", "q", f.q());

        var variant = new StringBuilder();
        add(variant, params, " AND v.colour = :colour", "colour", f.colour());
        add(variant, params, " AND v.size = :size", "size", f.size());
        add(variant, params, " AND v.fit = :fit", "fit", f.fit());
        if (!variant.isEmpty()) {
            where.append(" AND EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id")
                 .append(variant).append(")");
        }

        long total = jdbc.sql("SELECT count(*) FROM products p" + where)
            .params(params).query(Long.class).single();

        int page = f.page() == null ? 0 : Math.max(f.page(), 0);
        int pageSize = f.pageSize() == null ? 20 : Math.min(Math.max(f.pageSize(), 1), 100);
        String order = "cheapest".equals(f.sort()) ? "p.price_paise, p.id" : "p.created_at DESC, p.id";
        params.put("limit", pageSize);
        params.put("offset", (long) page * pageSize);

        var items = jdbc.sql("SELECT " + COLUMNS + " FROM products p" + where
                + " ORDER BY " + order + " LIMIT :limit OFFSET :offset")
            .params(params).query().listOfRows();
        return new ProductPage(items, page, pageSize, total);
    }

    @GetMapping("/{id}")
    Map<String, Object> one(@PathVariable UUID id) {
        var rows = jdbc.sql("SELECT " + COLUMNS + ", p.description FROM products p WHERE p.id = :id AND p.active")
            .param("id", id).query().listOfRows();
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
        }
        var product = new HashMap<>(rows.getFirst());
        product.put("variants", jdbc.sql("SELECT id, size, colour, fit, stock FROM product_variants WHERE product_id = :id "
                + "ORDER BY array_position(ARRAY['S','M','L','XL','XXL','SH','LH'], size)")
            .param("id", id).query().listOfRows());
        product.put("images", jdbc.sql("SELECT url FROM product_images WHERE product_id = :id ORDER BY position")
            .param("id", id).query().listOfRows());
        return product;
    }

    private static void add(StringBuilder sql, Map<String, Object> params,
                            String clause, String name, Object value) {
        if (value != null && !value.toString().isBlank()) {
            sql.append(clause);
            params.put(name, value);
        }
    }
}
