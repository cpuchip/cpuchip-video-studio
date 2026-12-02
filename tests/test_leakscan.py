"""tools/leakscan.py: every class fires on a planted example (its own selftest), a private email inside a JPEG's
metadata is found, and this repo's tree is clean."""
import os, shutil, subprocess, sys, tempfile, unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SCAN = os.path.join(ROOT, "tools", "leakscan.py")


class Leakscan(unittest.TestCase):
    def test_selftest(self):
        r = subprocess.run([sys.executable, SCAN, "--selftest"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout)
        self.assertNotIn("MISS", r.stdout)

    def test_metadata_in_a_picture(self):
        d = tempfile.mkdtemp()
        subprocess.run(["git", "init", "-q", d], check=True)
        # a JPEG-like file: binary bytes, then an XMP packet with a contact address in it
        with open(os.path.join(d, "photo.jpg"), "wb") as fh:
            fh.write(b"\xff\xd8\xff\xe1\x00\x40" + bytes(range(256)) + b"<xmp:Contact>someone" + b"@" + b"example.com</xmp:Contact>\x00\x01")
        r = subprocess.run([sys.executable, SCAN, "--root", d], capture_output=True, text=True)
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("email", r.stdout)
        shutil.rmtree(d)

    def test_repo_is_clean(self):
        r = subprocess.run([sys.executable, SCAN, "--root", ROOT], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout)


if __name__ == "__main__":
    unittest.main()
