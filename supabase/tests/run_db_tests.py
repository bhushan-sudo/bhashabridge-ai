"""Runs the BhashaBridge migrations, seed and test suite on a local PostgreSQL
with a Supabase-compatible stub (auth schema, roles, auth.uid())."""
import os
import subprocess
import sys
import pgserver

ROOT = "/scratch/work/bhashabridge-ai/supabase"
DATA = "/scratch/work/pgtest/data"

srv = pgserver.get_server(DATA)
uri = srv.get_uri()
PSQL = os.path.join(os.path.dirname(pgserver.__file__), "pginstall", "bin", "psql")


def run_file(path, stop=True):
    cmd = [PSQL, uri, "-v", "ON_ERROR_STOP=1" if stop else "ON_ERROR_STOP=0", "-f", path]
    p = subprocess.run(cmd, capture_output=True, text=True)
    return p.returncode, p.stdout, p.stderr


def psql_cmd(sql, stop=False):
    cmd = [PSQL, uri, "-v", "ON_ERROR_STOP=1" if stop else "ON_ERROR_STOP=0", "-c", sql]
    return subprocess.run(cmd, capture_output=True, text=True)


# 1. stub roles (ignore "already exists")
for role in ["anon", "authenticated", "service_role"]:
    extra = " bypassrls" if role == "service_role" else ""
    psql_cmd(f"create role {role} nologin{extra};")

# fresh schema: drop everything the previous run created
psql_cmd("drop schema if exists public cascade; create schema public;")
psql_cmd("drop schema if exists auth cascade;")

# 2. stub
rc, out, err = run_file(f"{ROOT}/tests/local_stub.sql")
print("stub:", rc, err.strip()[:400])

# 3. migrations in order
for f in ["0001_schema.sql", "0002_indexes.sql", "0003_functions_triggers.sql", "0004_rls_policies.sql"]:
    rc, out, err = run_file(f"{ROOT}/migrations/{f}")
    print(f"migration {f}: rc={rc}")
    if rc != 0:
        print(out[-2000:])
        print(err[-2000:])
        sys.exit(1)

# 4. seed
rc, out, err = run_file(f"{ROOT}/seed.sql")
print("seed: rc=%s" % rc)
print(err.strip()[-800:])
if rc != 0:
    print(out[-1500:])
    sys.exit(1)

# 5. tests
rc, out, err = run_file(f"{ROOT}/tests/database_test.sql")
print("tests rc:", rc)
print("---- notices ----")
for line in err.splitlines():
    if "PASS" in line or "FAIL" in line or "ALL TESTS" in line:
        print(line)
if rc != 0:
    print("---- full stderr ----")
    print(err[-4000:])
    print(out[-2000:])
