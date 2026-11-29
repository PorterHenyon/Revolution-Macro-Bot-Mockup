from rmhelper.ai import build_prompt, clean_key, parse_json
from rmhelper.transcript import format_transcript


def test_parse_json_tolerates_wrapping():
    assert parse_json('Sure:\n```json\n{"a": 1}\n```') == {"a": 1}
    assert parse_json("no json here") is None


def test_clean_key():
    assert clean_key("Sprout Step Stall!") == "sprout-step-stall"
    assert clean_key(None) is None
    assert clean_key("???") is None


def test_build_prompt_includes_logs():
    p = build_prompt("hello", [("a.log", "line")])
    assert "TRANSCRIPT:" in p and "LOG a.log" in p


def test_format_transcript():
    msgs = [{"ts": 0, "author": "BeeFan42", "role": "user", "content": "hi", "files": ["macro-log.txt"]}]
    out = format_transcript(42, msgs)
    assert "Ticket #0042" in out and "BeeFan42 (user): hi" in out and "attachment: macro-log.txt" in out
