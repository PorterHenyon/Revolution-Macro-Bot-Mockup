from rmhelper.redact import mask_text


def test_windows_username_masked():
    assert mask_text(r"loaded C:\Users\Porter\AppData\macro.ini") == r"loaded C:\Users\<user>\AppData\macro.ini"


def test_unix_home_masked():
    assert mask_text("/home/alice/macro/log.txt") == "/home/<user>/macro/log.txt"


def test_discord_token_masked():
    token = "A" * 26 + "." + "B" * 6 + "." + "c" * 38
    assert "<discord-token>" in mask_text(f"token {token}")
    assert "a" * 20 not in mask_text(f"x {token}")


def test_api_keys_masked():
    assert "<api-key>" in mask_text("key sk-" + "x" * 30)
    assert "<api-key>" in mask_text("AIza" + "b" * 35)


def test_key_value_secret_masked():
    assert mask_text("password=hunter2") == "password=<redacted>"


def test_email_and_ip_masked():
    out = mask_text("mail me at a.b@example.com from 192.168.1.20")
    assert "<email>" in out and "<ip>" in out


def test_plain_bug_text_unchanged():
    text = "macro keeps stopping at the sprout step after about 20 min, v2.3, 1080p"
    assert mask_text(text) == text
