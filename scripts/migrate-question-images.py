"""Move inline question PNGs to content-addressed WebP files on the VPS."""
import base64
import hashlib
import re
import subprocess
import sys
import tempfile
from pathlib import Path

directory = Path(sys.argv[1])
node = sys.argv[2]
sharp = sys.argv[3]
directory.mkdir(mode=0o755, parents=True, exist_ok=True)
prefix = "/question-images/"
checks = []
converted = {}
for database in ("gplx_dev", "gplx_prod"):
    psql = ["runuser", "-u", "postgres", "--", "psql", "-X", "-qAt",
            "-v", "ON_ERROR_STOP=1", "-d", database]
    read = subprocess.Popen(psql + ["-F", "\t", "-c", """
        SELECT bank_version, number, image_url FROM questions
        WHERE image_url LIKE 'data:image/png;base64,%'
        ORDER BY bank_version, number
    """], stdout=subprocess.PIPE, text=True, encoding="utf-8")
    updates = []
    for line in read.stdout:
        version, number, original = line.rstrip("\n").split("\t")
        assert re.fullmatch(r"[a-z0-9-]+", version) and number.isdecimal()
        fingerprint = hashlib.md5(original.encode("ascii")).hexdigest()
        name = converted.get(fingerprint)
        if name is None:
            data = subprocess.run([node, "-e", """
                const sharp = require(process.argv[1]);
                process.stdin.pipe(sharp()).webp({quality:87}).on('error', error => {
                    console.error(error.message);
                    process.exitCode = 1;
                }).pipe(process.stdout);
            """, sharp],
                input=base64.b64decode(original.split(",", 1)[1], validate=True),
                capture_output=True, check=True).stdout
            assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
            name = hashlib.sha256(data).hexdigest() + ".webp"
            target = directory / name
            if not target.exists():
                with tempfile.NamedTemporaryFile(dir=directory, delete=False) as temp:
                    temp.write(data)
                    path = Path(temp.name)
                path.chmod(0o644)
                path.replace(target)
            assert target.read_bytes() == data
            converted[fingerprint] = name
        updates.append(f"('{version}',{number},'{prefix}{name}','{fingerprint}')")
    if read.wait():
        raise RuntimeError(f"Read failed: {database}")
    checks.append((database, psql, updates))

# Publish every file before writing any of the database references.
for database, psql, updates in checks:
    if updates:
        values = ",\n".join(updates)
        subprocess.run(psql, text=True, check=True, input=f"""
            BEGIN;
            CREATE TEMP TABLE image_updates (version text, number int, path text, fingerprint text);
            INSERT INTO image_updates VALUES {values};
            DO $$
            DECLARE changed integer;
            BEGIN
                UPDATE questions q SET image_url = u.path
                FROM image_updates u WHERE q.bank_version = u.version AND q.number = u.number
                    AND md5(q.image_url) = u.fingerprint;
                GET DIAGNOSTICS changed = ROW_COUNT;
                IF changed <> {len(updates)} THEN RAISE EXCEPTION 'Image rows changed during migration'; END IF;
            END $$;
            COMMIT;
        """)
    print(f"{database}: {len(updates)} converted", flush=True)
    subprocess.run(psql + ["-c", """
        SELECT bank_version, count(*) FILTER (WHERE image_url LIKE '/question-images/%.webp'),
               count(*) FILTER (WHERE image_url LIKE 'data:%')
        FROM questions GROUP BY bank_version ORDER BY bank_version
    """], check=True)
