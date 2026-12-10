#!/usr/bin/env python3
"""Build bingo-index.json, nwl-words.json, and nwl-defs.json from NWL2023."""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "NWL2023.txt"
BINGO_OUT = ROOT / "docs" / "bingo-index.json"
WORDS_OUT = ROOT / "docs" / "nwl-words.json"
DEFS_OUT = ROOT / "docs" / "nwl-defs.json"
FLAT = ROOT / "data" / "nwl-789-words.txt"


def main() -> None:
    by_len: dict[int, dict[str, list[str]]] = {
        7: defaultdict(list),
        8: defaultdict(list),
        9: defaultdict(list),
    }
    all_words: set[str] = set()
    defs: dict[str, str] = {}
    bingo_total = 0

    with SRC.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            parts = line.split(None, 1)
            word = parts[0].upper()
            if not word.isalpha():
                continue
            definition = parts[1] if len(parts) > 1 else ""
            if 1 <= len(word) <= 15:
                all_words.add(word)
                if word not in defs:
                    defs[word] = definition
            if len(word) in by_len:
                sig = "".join(sorted(word))
                by_len[len(word)][sig].append(word)
                bingo_total += 1

    bingo = {
        str(length): {sig: sorted(words) for sig, words in sorted(buckets.items())}
        for length, buckets in by_len.items()
    }
    BINGO_OUT.write_text(json.dumps(bingo, separators=(",", ":")), encoding="utf-8")

    words_sorted = sorted(all_words)
    WORDS_OUT.write_text(json.dumps(words_sorted, separators=(",", ":")), encoding="utf-8")
    DEFS_OUT.write_text(json.dumps(defs, separators=(",", ":")), encoding="utf-8")

    flat = sorted({w for buckets in by_len.values() for ws in buckets.values() for w in ws})
    FLAT.write_text("\n".join(flat) + "\n", encoding="utf-8")

    print(f"Bingo index {bingo_total} words → {BINGO_OUT}")
    print(f"Hook word list {len(words_sorted)} words → {WORDS_OUT}")
    print(f"Definitions {len(defs)} → {DEFS_OUT}")
    print(f"Flat 7/8/9 list → {FLAT} ({len(flat)} unique)")


if __name__ == "__main__":
    main()
