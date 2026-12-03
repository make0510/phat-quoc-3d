CREATE TABLE IF NOT EXISTS worlds (
  id text PRIMARY KEY, version integer NOT NULL, revision integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS players (
  id uuid PRIMARY KEY, name varchar(24) NOT NULL, token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS contributions (
  world_id text REFERENCES worlds(id), player_id uuid REFERENCES players(id),
  score integer NOT NULL DEFAULT 0 CHECK(score >= 0), PRIMARY KEY(world_id,player_id)
);
CREATE TABLE IF NOT EXISTS placements (
  id uuid PRIMARY KEY, world_id text NOT NULL REFERENCES worlds(id),
  player_id uuid NOT NULL REFERENCES players(id), request_id uuid NOT NULL,
  x integer NOT NULL, y integer NOT NULL, z integer NOT NULL, material integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), undone_at timestamptz,
  UNIQUE(player_id,request_id)
);
CREATE TABLE IF NOT EXISTS blocks (
  world_id text REFERENCES worlds(id), x integer NOT NULL, y integer NOT NULL, z integer NOT NULL,
  material integer NOT NULL, placement_id uuid NOT NULL UNIQUE REFERENCES placements(id),
  PRIMARY KEY(world_id,x,y,z)
);
CREATE TABLE IF NOT EXISTS admin_actions (
  id bigserial PRIMARY KEY, placement_id uuid NOT NULL REFERENCES placements(id),
  actor text NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS placements_world_time ON placements(world_id,created_at DESC);
