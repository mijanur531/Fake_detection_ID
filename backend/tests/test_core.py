"""Pure stdlib + Pillow unit tests for core forensic, MRZ, and PII logic."""
import logging
import pathlib
import sys
import unittest

BACKEND_DIR = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from veridoc_api.logging_filters import PIIMaskingFilter
from verification.forensics import analyze_document_bytes, validate_magic_bytes
from verification.mrz_validator import compute_check_digit, validate_td3_line2
from verification.rules_data import COMPLIANCE_RULES_PAYLOAD


class TestCoreLogic(unittest.TestCase):
    def test_pii_filter_scrubs_args(self):
        flt = PIIMaskingFilter()
        rec = logging.LogRecord(
            name="test", level=logging.INFO, pathname="", lineno=1,
            msg="User %s phone %s aadhaar %s pan %s",
            args=("alice@gmail.com", "+919876543210", "1234 5678 9012", "ABCDE1234F"),
            exc_info=None,
        )
        self.assertTrue(flt.filter(rec))
        self.assertNotIn("alice@gmail.com", rec.msg)
        self.assertNotIn("9876543210", rec.msg)
        self.assertNotIn("1234 5678 9012", rec.msg)
        self.assertNotIn("ABCDE1234F", rec.msg)
        self.assertIsNone(rec.args)

    def test_mrz_td3_valid_and_tampered(self):
        doc, dob, exp, opt = "VRD849201", "940718", "320717", "<<<<<<<<<<<<<<"
        d_c, b_c, e_c, o_c = [compute_check_digit(x) for x in (doc, dob, exp, opt)]
        comp = compute_check_digit(f"{doc}{d_c}{dob}{b_c}{exp}{e_c}{opt}{o_c}")
        valid_line2 = f"{doc}{d_c}VRD{dob}{b_c}F{exp}{e_c}{opt}{o_c}{comp}"
        res_ok = validate_td3_line2(valid_line2)
        self.assertTrue(res_ok["mrz_valid"])
        self.assertTrue(res_ok["date_logic_valid"])
        self.assertEqual(res_ok["masked_document_number"], "XXXXX9201")

        tampered = valid_line2[:13] + "880718" + valid_line2[19:]
        res_bad = validate_td3_line2(tampered)
        self.assertFalse(res_bad["mrz_valid"])

    def test_magic_bytes_rejects_exe(self):
        with self.assertRaises(ValueError):
            validate_magic_bytes(b"MZ\x90\x00notanimage")

    def test_compliance_rules_complete(self):
        for key in ("indian_domestic", "foreign_international", "internal_policies", "judicial_penalties"):
            self.assertGreaterEqual(len(COMPLIANCE_RULES_PAYLOAD[key]), 3)

    def test_forensic_analysis_on_specimens(self):
        samples_dir = BACKEND_DIR.parent / "public" / "samples"
        gen_bytes = (samples_dir / "specimen_genuine.jpg").read_bytes()
        frg_bytes = (samples_dir / "specimen_forged.jpg").read_bytes()
        gen_res, _, _ = analyze_document_bytes(gen_bytes)
        frg_res, _, _ = analyze_document_bytes(frg_bytes)
        self.assertGreater(frg_res["forgery_score"], gen_res["forgery_score"])
        self.assertEqual(gen_res["verdict"], "GENUINE")
        self.assertEqual(frg_res["verdict"], "FORGED")

    def test_frontend_asset_safety_and_meta_injection(self):
        import tempfile
        from veridoc_api.frontend_views import render_injected_index, resolve_safe_asset

        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            assets = root / "assets"
            assets.mkdir()
            good = assets / "app.js"
            good.write_text("console.log('ok');", encoding="utf-8")
            idx = root / "index.html"
            idx.write_text("<html><head><title>Test</title></head><body></body></html>", encoding="utf-8")

            self.assertEqual(resolve_safe_asset(root, "assets/app.js"), good.resolve())
            self.assertIsNone(resolve_safe_asset(root, "../secret.txt"))
            injected = render_injected_index(idx, "/api/v1")
            self.assertIn('<meta name="veridoc-api-base" content="/api/v1" />', injected)


if __name__ == "__main__":
    unittest.main()
