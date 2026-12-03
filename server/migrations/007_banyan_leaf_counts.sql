ALTER TABLE swept_leaves
  ADD COLUMN IF NOT EXISTS leaf_count smallint NOT NULL DEFAULT 1 CHECK (leaf_count > 0);
