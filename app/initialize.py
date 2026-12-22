"""Initialize all Gateway CW tables atomically or emit SQL for the Neon editor."""
import argparse

from app.db import get_connection
from app.routes import community, gcw_log, membership, research

SCHEMA = "\n".join(module.SCHEMA for module in (membership, gcw_log, community, research))


def initialize():
    with get_connection() as conn:
        conn.execute(SCHEMA)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sql", action="store_true", help="Print SQL only, without connecting")
    if parser.parse_args().sql:
        print("BEGIN;", SCHEMA, "COMMIT;", sep="\n")
    else:
        initialize()
