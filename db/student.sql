CREATE TABLE IF NOT EXISTS student_accounts (
  id uuid PRIMARY KEY,
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  license text NOT NULL DEFAULT 'A1' CHECK (license IN ('A','A1','B','C','D'))
);
CREATE TABLE IF NOT EXISTS student_sessions (
  token_hash text PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES student_accounts(id),
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS student_runs (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES student_accounts(id),
  license text NOT NULL,
  bank_version text NOT NULL REFERENCES question_banks(version),
  mode text NOT NULL CHECK (mode IN ('all','critical','wrong','exam')),
  numbers int[] NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  completed_at timestamptz,
  score int,
  passed boolean
);
CREATE INDEX IF NOT EXISTS student_runs_owner ON student_runs(student_id, license, started_at DESC);
CREATE TABLE IF NOT EXISTS student_progress (
  student_id uuid REFERENCES student_accounts(id),
  bank_version text,
  number int,
  license text,
  correct_count int NOT NULL,
  answer_count int NOT NULL,
  last_correct boolean NOT NULL,
  PRIMARY KEY (student_id, bank_version, number, license),
  FOREIGN KEY (bank_version,number,license) REFERENCES question_licenses(bank_version,number,license)
);
