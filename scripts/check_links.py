"""Check repository-local Markdown links offline; external URLs are not fetched."""
import re
import unicodedata
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]


def anchors(text):
    result, seen = set(), {}
    for line in text.splitlines():
        match = re.match(r"^#{1,6}\s+(.+?)\s*#*$", line)
        if match:
            title = match[1].lower()
            slug = "".join(c for c in title if c in "-_ " or unicodedata.category(c)[0] in "LN").replace(" ", "-")
            count = seen.get(slug, 0)
            seen[slug] = count + 1
            result.add(slug if not count else f"{slug}-{count}")
    return result


def check(root=ROOT):
    paths = [*root.glob("*.md"), *root.glob("docs/**/*.md"),
             *root.glob("runbooks/**/*.md"), *root.glob("evals/*.md")]
    errors, count = [], 0
    for path in paths:
        source = path.read_text(encoding="utf-8")
        for match in re.finditer(r"\[[^\]]*\]\(([^\s)]+)\)", source):
            ref = match[1].strip("<>")
            if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", ref):
                continue
            target, _, fragment = unquote(ref).partition("#")
            destination = (path.parent / target).resolve() if target else path
            count += 1
            if not destination.is_relative_to(root) or not destination.exists():
                errors.append(f"{path.relative_to(root)}: missing/outside target {ref}")
            elif fragment and destination.suffix == ".md" and fragment not in anchors(destination.read_text(encoding="utf-8")):
                errors.append(f"{path.relative_to(root)}: missing heading {ref}")
    if errors:
        raise ValueError("\n".join(errors))
    print(f"PASS: {count} local Markdown links; external links not checked.")


if __name__ == "__main__":
    check()
