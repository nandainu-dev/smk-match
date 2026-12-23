ALTER TABLE participants
    ADD COLUMN name_hidden TINYINT(1) NOT NULL DEFAULT 0 AFTER full_name;
