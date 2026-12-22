"""Settings, all read from environment variables."""
import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
SITE_DIR = Path(os.getenv("AZIRA_SITE_DIR", BACKEND_DIR.parent))
DB_PATH = Path(os.getenv("AZIRA_DB", BACKEND_DIR / "data" / "azira.db"))
ORIGINS = [o.strip() for o in os.getenv("AZIRA_ORIGINS", "").split(",") if o.strip()]
# Set only behind a trusted gateway that verifies users and sends their id as X-Sender-Uid.
OWNER_UID = os.getenv("AZIRA_OWNER_UID", "")
SESSION_HOURS = 12
