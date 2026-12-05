"""Regression tests for deployment limits and diagnostic reference fixtures."""
import copy
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from jsonschema import ValidationError

import validate_data_access as access
import validate_examples as reference


class ReferenceValidationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.checks = reference.validators()
        cls.bundle = cls.load("multi_disease_bundle.json")
        cls.model = cls.load("model_manifest.json")
        cls.accessor = cls.load("data_accessor.json")

    @staticmethod
    def load(name):
        return json.loads((reference.EXAMPLES / name).read_text())

    def validate_model(self, model):
        model["artifact_hash"] = reference.artifact_hash(model)
        reference.validate(reference.model_bundle(self.bundle, model), self.checks)

    def test_clinic_model_limits(self):
        for tier in ("clinic_node", "clinic_workstation"):
            for settings in ({"max_job_ms": 30000}, {"max_job_ms": 86400000},
                             {"max_output_tokens": 384}, {"thinking_budget": 512}):
                with self.subTest(tier=tier, settings=settings):
                    model = copy.deepcopy(self.model)
                    model["deployment"].update(execution_tier=tier, **settings)
                    with self.assertRaises((ValueError, ValidationError)):
                        self.validate_model(model)

    def test_tool_thinking_budget(self):
        model = copy.deepcopy(self.model)
        model["ai_modality"] = "assisted_cdss"
        model["authority"]["tool_access"] = "approved_read_only"
        for budget in (None, 0, 511, 512):
            with self.subTest(budget=budget):
                if budget is None:
                    model["deployment"].pop("thinking_budget")
                else:
                    model["deployment"]["thinking_budget"] = budget
                if budget == 512:
                    self.validate_model(model)
                else:
                    with self.assertRaises((ValueError, ValidationError)):
                        self.validate_model(model)

    def test_hardware_specific_memory_budgets(self):
        model = copy.deepcopy(self.model)
        model["deployment"]["peak_memory_bytes"] = 32 * 1024**3
        self.validate_model(model)
        bundle = copy.deepcopy(self.bundle)
        for manifest in bundle["knowledge_manifests"]:
            manifest["retrieval"]["storage_contract"]["shared_background_budget_bytes"] = 4 * 1024**3
        reference.refresh_hashes(bundle)
        reference.validate(bundle, self.checks)

    def test_standalone_accessor_fixtures(self):
        checker = self.checks["data_accessor.schema.json"]
        prefix = checker.schema["$id"] + "#/$defs/"
        checker.evolve(schema={"$ref": prefix + "policy"}).validate(self.load("data_accessor_policy.json"))
        stream = self.load("data_accessor_stream.json")
        for item in stream:
            checker.evolve(schema={"oneOf": [{"$ref": prefix + name} for name in
                                           ("DataAcquisition", "DataAccessorError")]}).validate(item)
        self.assertEqual(stream, self.accessor["acquisitions"] + self.accessor["errors"])

    def test_fixture_drift_is_rejected(self):
        for filename in ("data_accessor.json", "data_accessor_policy.json", "data_accessor_stream.json"):
            with self.subTest(filename=filename), TemporaryDirectory() as directory:
                folder = Path(directory)
                for name in ("data_accessor.json", "data_accessor_policy.json", "data_accessor_stream.json"):
                    value = self.load(name)
                    if name == filename:
                        # Valid declarations individually; divergent copies must still fail.
                        if name == "data_accessor_stream.json":
                            value[0]["payload_ref"] = "fixture.changed-payload"
                        else:
                            policy = value["policy"] if name == "data_accessor.json" else value
                            policy["max_input_bytes"] += 1
                    (folder / name).write_text(json.dumps(value))
                with self.assertRaisesRegex(ValueError, "Standalone accessor .* drift"):
                    access.validate_fixtures(self.checks, folder)

    def test_default_command_validates_accessors(self):
        with patch.object(reference, "validate", return_value=None), \
             patch("sys.argv", ["validate_examples.py"]), \
             patch.object(access, "validate_fixtures", create=True, side_effect=ValueError("fixture rejected")):
            with self.assertRaisesRegex(ValueError, "fixture rejected"):
                reference.main()

    def test_ct_windows_match_channels(self):
        for windows, channels in ((1, 1), (3, 3), (1, 3), (3, 1)):
            with self.subTest(windows=windows, channels=channels):
                example = copy.deepcopy(self.accessor)
                example["policy"]["ct_windows"] = example["policy"]["ct_windows"][:windows]
                ct = next(item for item in example["acquisitions"] if item["data_source"] == "DICOM_CT_VOLUME")
                ct["shape"][-1] = channels
                ct["decoded_bytes"] = math.prod(ct["shape"])
                if windows == channels:
                    access.validate(example, self.checks)
                else:
                    with self.assertRaisesRegex(ValueError, "CT window/channel mismatch"):
                        access.validate(example, self.checks)


if __name__ == "__main__":
    unittest.main()
