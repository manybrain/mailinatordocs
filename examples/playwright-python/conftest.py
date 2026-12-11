from pathlib import Path

from dotenv import load_dotenv

# CI/shell variables take precedence over the Git-ignored local file.
load_dotenv(Path(__file__).with_name(".env"), override=False)
