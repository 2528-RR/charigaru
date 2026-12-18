import unicodedata
from difflib import SequenceMatcher


def normalize(s):
    return "".join(
        c
        for c in unicodedata.normalize("NFC", s.casefold())
        if not c.isspace() and not unicodedata.category(c).startswith("P")
    )


def compare(expected, heard):
    a, b = normalize(expected), normalize(heard)
    return dict(
        match=bool(a and a == b),
        differences=[
            dict(expected=a[i:j], heard=b[k:l])
            for op, i, j, k, l in SequenceMatcher(None, a, b).get_opcodes()
            if op != "equal"
        ][:2],
    )
