import json
import unittest
from pathlib import Path

from pricing import calculate_quote


EXAMPLES = Path(__file__).resolve().parents[1] / "examples"


class PricingTests(unittest.TestCase):
    def setUp(self):
        self.order = json.loads(
            (EXAMPLES / "standard-order.json").read_text(encoding="utf-8"),
            parse_float=str, parse_int=str,
        )

    def test_hand_calculated_order(self):
        expected = json.loads((EXAMPLES / "standard-result.json").read_text(encoding="utf-8"))
        self.assertEqual(calculate_quote(self.order), expected)

    def test_zero_markup(self):
        self.order["markup_percent"] = "0"
        result = calculate_quote(self.order)
        self.assertEqual(result["regular_price"], "6.08")

    def test_invalid_values_identify_the_field(self):
        invalid = (
            ("material_g", "-1"), ("print_hours", "-0.01"), ("power_w", ""),
            ("electricity_yuan_per_kwh", "nan"), ("labor_yuan", "十元"),
        )
        for field, value in invalid:
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, field):
                calculate_quote({**self.order, field: value})

    def test_missing_field(self):
        del self.order["material_g"]
        with self.assertRaisesRegex(ValueError, "material_g"):
            calculate_quote(self.order)
