#!/usr/bin/env python3
"""Offline check of the sync-envelope schema and its fixtures. Not a sync implementation."""
import argparse
import copy
import hashlib
import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker, ValidationError

HERE = Path(__file__).resolve().parent
SCHEMA = HERE / "sync-envelope.schema.json"
FIXTURES = HERE / "fixtures"
# Mirrors the fixture convention in docs/schemas/README.md. The interoperable canonicalization
# and signature envelope is an open R3/R4 decision; this is not a frozen wire format.
ALGORITHM = "PROVISIONAL-sha256-sorted-keys-compact"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def payload_hash(payload):
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":"),
                                     ensure_ascii=False).encode("utf-8")).hexdigest()


def validator(definition):
    schema = json.loads(SCHEMA.read_text())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator({"$ref": f"#/$defs/{definition}", **schema},
                                format_checker=FormatChecker())


def check_batch(batch):
    seen, previous = [], 0
    for event in batch["events"]:
        require(event["origin_node_id"] == batch["origin_node_id"], "Foreign node event in batch")
        require(event["origin_sequence"] > previous, "origin_sequence not strictly increasing")
        previous = event["origin_sequence"]
        require(event["payload_hash_algorithm"] == ALGORITHM, "Unexpected hash algorithm")
        require(event["payload_hash"] == payload_hash(event["payload"]), "payload_hash mismatch")
        require(all(d in seen for d in event["dependencies"]),
                "Dependency not committed earlier in the batch")
        require(event["event_id"] not in seen, "Duplicate event_id within one batch")
        seen.append(event["event_id"])
    return len(batch["events"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    batch = json.loads((FIXTURES / "push-batch.json").read_text())
    receipt = json.loads((FIXTURES / "push-receipt.json").read_text())
    page = json.loads((FIXTURES / "pull-page.json").read_text())
    conflict = json.loads((FIXTURES / "conflict-duplicate-event-id.json").read_text())

    validator("pushRequest").validate(batch)
    validator("pushResponse").validate(receipt)
    validator("pullResponse").validate(page)
    validator("pushRequest").validate(conflict["request"])
    validator("pushResponse").validate(conflict["response"])
    events = check_batch(batch) + check_batch({"origin_node_id": page["events"][0]["origin_node_id"],
                                               "events": page["events"]})

    require({r["event_id"] for r in receipt["receipts"]} == {e["event_id"] for e in batch["events"]},
            "Receipt set does not cover the batch")
    stored = conflict["response"]["receipts"][0]["conflict"]
    require(stored["observed_payload_hash"] != stored["stored_payload_hash"],
            "Conflict fixture does not actually differ")
    require(stored["behavior"] == "quarantine_for_review", "Conflicting payload must quarantine")
    print(f"PASS: schema valid; 4 fixtures conform; {events} envelopes hash-verified and "
          "dependency-ordered; duplicate-id conflict quarantines.")

    if args.self_test:
        negatives = [
            ("tampered payload", lambda b: b["events"][0]["payload"].update(status="amended")),
            ("reordered dependency", lambda b: b["events"].reverse()),
            ("repeated sequence", lambda b: b["events"][1].update(origin_sequence=b["events"][0]["origin_sequence"])),
            ("foreign node event", lambda b: b["events"][0].update(origin_node_id="clinic-synth-other-99")),
            ("unknown aggregate type", lambda b: b["events"][0].update(aggregate_type="MedicationRequest")),
            ("frozen hash algorithm claim", lambda b: b["events"][0].update(payload_hash_algorithm="sha256-jcs")),
        ]
        for label, mutate in negatives:
            bad = copy.deepcopy(batch)
            mutate(bad)
            try:
                validator("pushRequest").validate(bad)
                check_batch(bad)
            except (ValueError, ValidationError):
                continue
            raise AssertionError(f"Negative case unexpectedly accepted: {label}")
        print(f"PASS: {len(negatives)} invalid mutations rejected.")

    print("Reference verification only: no sync implementation, agreed canonicalization or "
          "partner round-trip evidence is established.")


if __name__ == "__main__":
    main()
