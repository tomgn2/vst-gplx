BEGIN;
-- Cấp mã chung cho lớp và quản lý; không tái sử dụng mã đã thu hồi.
CREATE TABLE IF NOT EXISTS training_invite_codes (
  code text PRIMARY KEY CHECK (code ~ '^[A-HJ-NP-Z2-9]{4}$')
);
CREATE OR REPLACE FUNCTION next_training_invite() RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  candidate text;
  alphabet CONSTANT text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  FOR attempt IN 1..100 LOOP
    SELECT string_agg(substr(alphabet,1+floor(random()*32)::int,1),'')
      INTO candidate FROM generate_series(1,4);
    INSERT INTO training_invite_codes(code) VALUES(candidate) ON CONFLICT DO NOTHING;
    IF FOUND THEN RETURN candidate; END IF;
  END LOOP;
  RAISE EXCEPTION 'Không cấp được mã mời mới';
END;
$$;
CREATE TABLE IF NOT EXISTS manager_accounts (
  account_id uuid PRIMARY KEY REFERENCES student_accounts(id),
  display_name text NOT NULL,
  invite_code text UNIQUE NOT NULL DEFAULT next_training_invite()
);
CREATE TABLE IF NOT EXISTS training_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id uuid NOT NULL REFERENCES manager_accounts(account_id),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  license text NOT NULL CHECK (license IN ('A1','A','B','C','D')),
  exam_date date,
  invite_code text UNIQUE NOT NULL DEFAULT next_training_invite(),
  open boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS training_members (
  class_id uuid REFERENCES training_classes(id),
  student_id uuid REFERENCES student_accounts(id),
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 100),
  status text NOT NULL CHECK (status IN ('pending','active','declined','left')),
  consented_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  PRIMARY KEY (class_id,student_id)
);
CREATE INDEX IF NOT EXISTS training_members_student ON training_members(student_id);
CREATE INDEX IF NOT EXISTS training_classes_manager ON training_classes(manager_id);
ALTER TABLE training_members ADD COLUMN IF NOT EXISTS manager_note text;
ALTER TABLE training_members ADD COLUMN IF NOT EXISTS reminder text;
ALTER TABLE manager_accounts ADD COLUMN IF NOT EXISTS legacy_code text;
ALTER TABLE training_classes ADD COLUMN IF NOT EXISTS legacy_code text;
ALTER TABLE manager_accounts ALTER COLUMN invite_code SET DEFAULT next_training_invite();
ALTER TABLE training_classes ALTER COLUMN invite_code SET DEFAULT next_training_invite();
UPDATE manager_accounts SET legacy_code=invite_code,invite_code=DEFAULT WHERE length(invite_code)=32;
UPDATE training_classes SET legacy_code=invite_code,invite_code=DEFAULT WHERE length(invite_code)=32;
COMMIT;
