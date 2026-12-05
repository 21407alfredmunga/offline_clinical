"""Reference envelope checks only: no image decoding, network access or clinical use."""
import copy
import json
import math
from pathlib import Path

from jsonschema import ValidationError

HERE = Path(__file__).resolve().parent


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate(example, checks):
    checks["data_accessor.schema.json"].validate(example)
    policy = example["policy"]
    sequences = {}
    for item in example["acquisitions"]:
        previous = sequences.get(item["request_id"], -1)
        require(item["sequence"] > previous, "Repeated/reordered stream item")
        sequences[item["request_id"]] = item["sequence"]
        require(item["decoded_bytes"] <= policy["max_decoded_bytes"], "Decoded byte cap exceeded")
        require(item["transform_profile"] == {"id": policy["profile_id"], "version": policy["profile_version"]}, "Wrong transform profile")
        shape = item.get("shape")
        if shape:
            volume = item["data_source"] in ("DICOM_CT_VOLUME", "DICOM_MRI_VOLUME")
            require(len(shape) == (4 if volume else 3), "Wrong dimensionality")
            require(shape[-1] in ((1, 3) if item["data_source"] in ("DICOM_CXR_IMAGES", "DICOM_CT_VOLUME", "DICOM_MRI_VOLUME") else (3,)), "Wrong normalized channels")
            if item["data_source"] == "DICOM_CT_VOLUME":
                require(shape[-1] == len(policy["ct_windows"]), "CT window/channel mismatch")
            require(math.prod(shape) == item["decoded_bytes"], "uint8 shape/byte mismatch")
            require(shape[-3] * shape[-2] <= policy["max_read_pixels"], "Pixel read cap exceeded")
            require(not volume or shape[0] <= policy["max_frames"], "Frame cap exceeded")
        patch = item.get("patch")
        if patch:
            require(patch["x"] + patch["width"] <= patch["source_width"] and patch["y"] + patch["height"] <= patch["source_height"], "Patch outside image")
            require(shape and shape[-3:-1] == [patch["height"], patch["width"]], "Patch/output shape mismatch")
        if "downsampling" in item:
            require(item["downsampling"] <= policy["max_downsampling"], "Downsampling cap exceeded")
        if item["transport"] == "DicomDigitalPathologyData":
            require(item["dicom_store"] in policy["approved_dicom_stores"], "Unapproved DICOM store")


def validate_fixtures(checks, directory=HERE / "examples"):
    example = json.loads((directory / "data_accessor.json").read_text())
    validate(example, checks)
    policy = json.loads((directory / "data_accessor_policy.json").read_text())
    stream = json.loads((directory / "data_accessor_stream.json").read_text())
    require(isinstance(stream, list) and all(isinstance(item, dict) for item in stream), "Invalid accessor stream")
    standalone = {"schema_version": "1.0.0", "synthetic": True, "policy": policy,
                  "acquisitions": [item for item in stream if "data_source" in item],
                  "errors": [item for item in stream if "data_source" not in item]}
    validate(standalone, checks)
    require(policy == example["policy"], "Standalone accessor policy drift")
    require(stream == example["acquisitions"] + example["errors"], "Standalone accessor stream drift")
    return example


def self_test(example, checks):
    mutations = [
        ("node remote fetch", lambda x: x["acquisitions"][0].update(transport="HttpImageData")),
        ("missing lifecycle", lambda x: x["policy"].pop("lifecycle")),
        ("replayable stream", lambda x: x["policy"].update(stream_semantics="replay")),
        ("daemon cache writer", lambda x: x["policy"].update(cache_commit="daemon")),
        ("overlarge pixel limit", lambda x: x["policy"].update(max_read_pixels=100000001)),
        ("patch outside source", lambda x: x["acquisitions"][3]["patch"].update(x=17)),
        ("padding allowed", lambda x: x["policy"].update(require_patches_fully_in_source_image=False)),
        ("overlarge downsample", lambda x: x["acquisitions"][3].update(downsampling=8.01)),
        ("unapproved store", lambda x: x["acquisitions"][3].update(dicom_store="https://dicom.example.invalid/other")),
        ("ambiguous level", lambda x: x["acquisitions"][5]["level_selector"].update(pixel_spacing_mmp=0.001)),
        ("negative level", lambda x: x["acquisitions"][5].update(level_selector={"level_index":-1})),
        ("zero window width", lambda x: x["policy"]["ct_windows"][0].update(width=0)),
        ("two-channel CT windows", lambda x: x["policy"]["ct_windows"].pop()),
        ("CT window/channel mismatch", lambda x: x["policy"].update(ct_windows=x["policy"]["ct_windows"][:1])),
        ("unbounded retry", lambda x: x["policy"]["http"].update(max_retries=10)),
        ("unbounded timeout", lambda x: x["policy"]["http"].update(total_deadline_seconds=0)),
        ("wrong ICC hash", lambda x: x["policy"].update(icc_cache_hash="SHA-256")),
        ("credential leak", lambda x: x["errors"][0]["credentials"].update(authorization="synthetic-secret")),
        ("raw exception payload", lambda x: x["errors"][0].update(cause="untrusted exception")),
        ("unknown code", lambda x: x["errors"][0].update(code="UNKNOWN")),
        ("source URL as payload", lambda x: x["acquisitions"][0].update(payload_ref="https://example.invalid/?token=fake")),
        ("wrong source tag", lambda x: x["acquisitions"][0].update(data_source="DICOM_CXR")),
        ("mismatched handler", lambda x: x["acquisitions"][0].update(handler="OpenSlideHandler")),
        ("replayed item", lambda x: x["acquisitions"][1].update(sequence=0)),
        ("byte cap", lambda x: x["policy"].update(max_decoded_bytes=1)),
        ("wrong byte shape", lambda x: x["acquisitions"][0].update(decoded_bytes=767)),
        ("wrong profile", lambda x: x["acquisitions"][0]["transform_profile"].update(version="9.0.0")),
        ("unknown report version", lambda x: x["acquisitions"][0].update(report_version=0)),
        ("raw grayscale microscopy", lambda x: x["acquisitions"][4].update(shape=[16,16,1],decoded_bytes=256)),
    ]
    for label, mutate in mutations:
        bad = copy.deepcopy(example)
        mutate(bad)
        try:
            validate(bad, checks)
        except (ValueError, ValidationError):
            pass
        else:
            raise AssertionError(f"Invalid data-access declaration accepted: {label}")
    for selector in ({"level_index":0}, {"dimensions":[32,32]}, {"pixel_spacing_mmp":0.001}):
        good = copy.deepcopy(example)
        good["acquisitions"][5]["level_selector"] = selector
        validate(good, checks)
    sources = {item["data_source"] for item in example["acquisitions"]}
    codes = {item["code"] for item in example["errors"]}
    defs = json.loads((HERE / "platform_contract.schema.json").read_text())["$defs"]
    require(sources == set(defs["accessor_data_source"]["enum"]), "Incomplete AccessorDataSource coverage")
    require(codes == set(defs["data_accessor_error_code"]["enum"]), "Incomplete DataAccessorError catalog")
    print(f"PASS: {len(sources)} source tags, {len(codes)} error codes and three level selectors; {len(mutations)} invalid accessor declarations rejected. Pixel/runtime behavior is untested.")
