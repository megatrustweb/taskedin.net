"""Producer-side bounded config identity discovery; prints no image configuration."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from contract import Rejected
from image_archive import inspect_images


def main():
    parser = argparse.ArgumentParser(description="Discover validated portable Docker image identities")
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--commit", required=True)
    args = parser.parse_args()
    try:
        proof = inspect_images(args.archive, args.commit)
        print(json.dumps({"configIds": {service: identity.config_id for service, identity in proof.identities.items()},
                          "expandedBytes": int(proof)}, sort_keys=True))
    except Rejected as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
