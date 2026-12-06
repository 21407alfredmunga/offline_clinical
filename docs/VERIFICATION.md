# Reproducible reference checks

The reference tooling baseline is **CPython 3.15.2 on Linux x86_64**, recorded in [.python-version](../.python-version). This pins the validation environment, not the future application stack. [requirements.lock](schemas/requirements.lock) pins all five direct/transitive packages and wheel SHA-256 hashes. The binary `rpds-py` hash targets this platform; other platforms need a reviewed lock extension, not disabled hash verification.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install --require-hashes --only-binary=:all: -r docs/schemas/requirements.lock
.venv/bin/python scripts/check.py
```

Provision wheels once for a disconnected machine with the same Python/platform:

```bash
python3 -m pip download --require-hashes --only-binary=:all: -r docs/schemas/requirements.lock --dest /tmp/clinic-wheels
.venv/bin/python -m pip install --no-index --find-links=/tmp/clinic-wheels --require-hashes --only-binary=:all: -r docs/schemas/requirements.lock
```

`scripts/check.py` verifies installed versions, all reference schemas/fixtures and negative cases, regression tests, local Markdown links, release-plan consistency, graph smoke cases, synthetic maternity/NCD expected cases, the synthetic rule review, target-device and retrieval evidence, generated-bytecode hygiene and whitespace. After dependencies are installed, these checks require no network. They do not test an application, external links, clinical safety or target-device model performance. [pip's secure-install documentation](https://pip.pypa.io/en/stable/topics/secure-installs/) describes the hash and binary-only installation controls used here.

The [GitHub Actions workflow](../.github/workflows/reference-checks.yml) runs the same command for pull requests, main-branch pushes and manual dispatch, with read-only repository permission and immutable action commit pins. [Checkout](https://github.com/actions/checkout/releases/tag/v7.0.1) and [setup-python](https://github.com/actions/setup-python/releases/tag/v7.1.0) pins were resolved from their release tags on 5 December 2026. A local pass is not a hosted Actions result: the workflow runs after these changes are pushed. No remote branch-protection setting was changed; after the first hosted pass, the repository administrator can require the `reference-checks` status before merge.

For dependency updates, select exact versions, download the matching wheels, record their hashes, and verify installation into a fresh environment with `--no-index` before running the full checks. Keep wheels and generated reports out of Git. The removed tracked `.pyc` is replaced by source validation; [.gitignore](../.gitignore) excludes Python caches, virtual environments, local secrets, model weights and generated evaluation output.
