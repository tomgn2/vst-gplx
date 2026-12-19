CREATE TABLE IF NOT EXISTS regions (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE IF NOT EXISTS schools (
  id text PRIMARY KEY, region_id text NOT NULL REFERENCES regions(id), name text NOT NULL
);
CREATE TABLE IF NOT EXISTS learners (
  id text PRIMARY KEY, school_id text NOT NULL REFERENCES schools(id), name text NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id text NOT NULL REFERENCES learners(id),
  mode text NOT NULL CHECK (mode IN ('practice','exam')),
  license text NOT NULL, bank_version text NOT NULL,
  answers jsonb NOT NULL, score int NOT NULL, total int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_learner_date ON attempts(learner_id, created_at DESC);
CREATE TABLE IF NOT EXISTS question_banks (
  version text PRIMARY KEY, source_url text NOT NULL, effective_from date
);
CREATE TABLE IF NOT EXISTS questions (
  bank_version text REFERENCES question_banks(version), number int,
  prompt text NOT NULL, choices jsonb NOT NULL, correct_index int NOT NULL,
  critical boolean NOT NULL DEFAULT false, image_url text, topic text,
  PRIMARY KEY (bank_version,number)
);
CREATE TABLE IF NOT EXISTS question_licenses (
  bank_version text, number int, license text,
  PRIMARY KEY (bank_version,number,license),
  FOREIGN KEY (bank_version,number) REFERENCES questions(bank_version,number)
);
