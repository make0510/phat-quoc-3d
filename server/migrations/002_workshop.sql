CREATE TABLE IF NOT EXISTS workshop_history (
  id uuid PRIMARY KEY, world_id text NOT NULL REFERENCES worlds(id),
  player_id uuid NOT NULL REFERENCES players(id), request_id uuid NOT NULL,
  piece text NOT NULL, rotation integer NOT NULL CHECK(rotation BETWEEN 0 AND 3),
  x integer NOT NULL, y integer NOT NULL, z integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), undone_at timestamptz,
  undo_actor text, undo_reason text,
  UNIQUE(player_id,request_id)
);
CREATE TABLE IF NOT EXISTS workshop_cells (
  world_id text NOT NULL REFERENCES worlds(id), x integer NOT NULL, y integer NOT NULL, z integer NOT NULL,
  piece_id uuid NOT NULL REFERENCES workshop_history(id), PRIMARY KEY(world_id,x,y,z)
);
CREATE INDEX IF NOT EXISTS workshop_cells_piece ON workshop_cells(piece_id);
CREATE INDEX IF NOT EXISTS workshop_history_world_time ON workshop_history(world_id,created_at DESC);
