CREATE TABLE IF NOT EXISTS project_publications (
  world_id text NOT NULL REFERENCES worlds(id),
  project text NOT NULL,
  source_revision integer NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  blocks jsonb NOT NULL CHECK(jsonb_typeof(blocks)='array'),
  PRIMARY KEY(world_id,project)
);
