"""Run once against each new Gateway CW database."""
from app.routes import community, gcw_log, membership, research

if __name__ == "__main__":
    membership.initialize()
    gcw_log.initialize()
    community.initialize()
    research.initialize()
