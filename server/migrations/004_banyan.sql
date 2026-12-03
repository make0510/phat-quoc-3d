CREATE TABLE IF NOT EXISTS swept_leaves (
  world_id text NOT NULL REFERENCES worlds(id),
  leaf_id uuid NOT NULL,
  player_id uuid NOT NULL REFERENCES players(id),
  deposited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(world_id, leaf_id)
);

CREATE INDEX IF NOT EXISTS swept_leaves_player ON swept_leaves(world_id, player_id);
