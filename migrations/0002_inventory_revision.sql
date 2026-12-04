CREATE TABLE inventory_revision (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL
);

INSERT INTO inventory_revision (id, revision) VALUES (1, 0);

CREATE TRIGGER inventory_product_created AFTER INSERT ON products BEGIN
  UPDATE inventory_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER inventory_product_updated AFTER UPDATE ON products BEGIN
  UPDATE inventory_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER inventory_product_deleted AFTER DELETE ON products BEGIN
  UPDATE inventory_revision SET revision = revision + 1 WHERE id = 1;
END;
