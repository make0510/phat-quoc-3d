CREATE TABLE IF NOT EXISTS merit_spends (
  world_id text NOT NULL REFERENCES worlds(id),
  player_id uuid NOT NULL REFERENCES players(id),
  request_id uuid NOT NULL,
  spent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  cancelled boolean NOT NULL DEFAULT false,
  PRIMARY KEY (world_id, player_id, request_id)
);
CREATE INDEX IF NOT EXISTS merit_spends_recent ON merit_spends(world_id, player_id, spent_at DESC) WHERE NOT cancelled;
