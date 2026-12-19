import json
import unittest
from pathlib import Path

from quote_text import format_quote


SAMPLE = Path(__file__).resolve().parents[1] / "examples" / "standard-result.json"


class QuoteTextTests(unittest.TestCase):
    def setUp(self):
        self.result = json.loads(SAMPLE.read_text(encoding="utf-8"))

    def test_summary(self):
        self.assertEqual(format_quote(self.result), "\n".join([
            "3D打印报价",
            "成本合计：¥6.08",
            "成本价：¥6.08",
            "加价报价：¥7.30",
            "计费说明：成本价不含加价，报价按设定的成本加价率计算。",
        ]))

    def test_supplied_price_is_used_verbatim(self):
        self.result["regular_price"] = "88.80"
        original = self.result.copy()
        self.assertIn("加价报价：¥88.80", format_quote(self.result))
        self.assertEqual(self.result, original)

    def test_missing_required_fields(self):
        for field in ("regular_price", "material_loss_cost", "currency"):
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, field):
                format_quote({key: value for key, value in self.result.items() if key != field})

    def test_amount_keeps_cent_precision(self):
        self.result["regular_price"] = "7.3"
        with self.assertRaisesRegex(ValueError, "regular_price"):
            format_quote(self.result)
