"""Anonymous fake-tar tests for both independent release validators.

No actual archive, checkout, game asset, Git subprocess or output write is used.
"""
import hashlib
import importlib.util
import io
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

HERE = Path(__file__).parent

def load(name):
    spec = importlib.util.spec_from_file_location(name, HERE / (name + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

verification = types.SimpleNamespace(REQUIRED={"a"}, OPTIONAL={"b"}, verify=lambda files: None)
with patch.dict(sys.modules, {"verify_package": verification}):
    stage = load("stage_release")
    with patch.dict(sys.modules, {"stage_release": stage}):
        checkout = load("validate_checkout")

class Member:
    def __init__(self, name, data=b"x", regular=True):
        self.name, self.data, self.regular = name, data, regular

    def isfile(self):
        return self.regular

class Reader:
    def __init__(self, members):
        self.members = members

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def __iter__(self):
        return iter(self.members)

    def extractfile(self, member):
        return io.BytesIO(member.data)

class ReleaseMemberContract(unittest.TestCase):
    def stage_check(self, members):
        writer = MagicMock()
        output_path = MagicMock()
        file = output_path.return_value.open.return_value.__enter__.return_value
        with patch.object(stage, "snapshot", return_value={"a": b"x", "b": b"y"}), \
             patch.object(stage.tarfile, "open", side_effect=[writer, Reader(members)]), \
             patch.object(stage, "Path", output_path):
            result = stage.prepare("anonymous-source", "anonymous-out")
        self.assertEqual(result, hashlib.sha256(b"").hexdigest())
        file.write.assert_called_once_with(b"")

    def checkout_check(self, members):
        def fake_git(root, *args):
            if args[0] == "ls-tree":
                return b"100644 blob abc\ta\x00100644 blob def\tb\x00"
            if args[:2] == ("cat-file", "blob"):
                return {"abc": b"x", "def": b"y"}[args[2]]
            raise AssertionError(args)
        with patch.object(checkout.tarfile, "open", return_value=Reader(members)), \
             patch.object(checkout, "git", side_effect=fake_git):
            checkout.verify_tree("anonymous-root", "0" * 40, "anonymous-archive")

    def test_normal(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                check([Member("./a"), Member("./b", b"y")])

    def test_normalized_original_compatibility(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                check([Member("a"), Member("./b", b"y")])

    def test_duplicate_exact(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                with self.assertRaisesRegex(ValueError, "duplicate"):
                    check([Member("./a"), Member("./a"), Member("./b", b"y")])

    def test_duplicate_alias(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                with self.assertRaisesRegex(ValueError, "duplicate"):
                    check([Member("./a", b"wrong"), Member("a"), Member("./b", b"y")])

    def test_nonregular_ignored_before(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                with self.assertRaisesRegex(ValueError, "regular"):
                    check([Member("./a"), Member("./extra", regular=False), Member("./b", b"y")])

    def test_nonregular_shadow(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                with self.assertRaisesRegex(ValueError, "regular"):
                    check([Member("./a"), Member("./a", regular=False), Member("./b", b"y")])

    def test_existing_bytes_mismatch(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                with self.assertRaises(ValueError):
                    check([Member("./a", b"wrong"), Member("./b", b"y")])

    def test_existing_missing_member(self):
        for check in (self.stage_check, self.checkout_check):
            with self.subTest(check=check.__name__):
                with self.assertRaises(ValueError):
                    check([Member("./a")])

if __name__ == "__main__":
    unittest.main()
