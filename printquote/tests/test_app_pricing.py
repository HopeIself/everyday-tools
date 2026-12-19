import json
from pathlib import Path
import random
import shutil
import subprocess
import unittest

from contract import INPUT_LABELS
from pricing import calculate_quote


ROOT = Path(__file__).resolve().parents[1]
NODE = shutil.which("node")
CHECK = """
const fs = require('node:fs');
const engine = require('./web/pricing.js');
const orders = JSON.parse(fs.readFileSync(0, 'utf8'));
const answers = orders.map(order => {
  try { return engine.calculateQuote(order); }
  catch (error) { return { invalidField: error.field }; }
});
process.stdout.write(JSON.stringify(answers));
"""


@unittest.skipUnless(NODE, "需要 Node.js 来核对两端共用的报价引擎")
class AppPricingTests(unittest.TestCase):
    def evaluate(self, orders):
        process = subprocess.run([NODE, "-e", CHECK], cwd=ROOT, input=json.dumps(orders),
                                 capture_output=True, text=True, encoding="utf-8", check=True)
        return json.loads(process.stdout)

    def test_apps_match_python_reference(self):
        standard = json.loads((ROOT / "examples/standard-order.json").read_text(encoding="utf-8"),
                              parse_float=str, parse_int=str)
        zero = dict.fromkeys(INPUT_LABELS, "0")
        rounding = dict(zero, material_g="100", material_yuan_per_kg="0.05", material_loss_percent="50",
                        print_hours="1", machine_yuan_per_hour="0.005", markup_percent="25")
        electricity = dict(zero, print_hours="2", power_w="1000", electricity_yuan_per_kwh="0.60")
        orders = [standard, zero, rounding, electricity, dict(standard, markup_percent="0"),
                  dict(standard, material_loss_percent="0"), dict(standard, labor_yuan="1.235", other_yuan=".015")]
        rng = random.Random(612)
        for _ in range(64):
            orders.append({field: f"{rng.randrange(200)}.{rng.randrange(1000):03d}" for field in INPUT_LABELS})
        results = self.evaluate(orders)
        self.assertEqual(results, [calculate_quote(order) for order in orders])
        self.assertEqual((results[2]["friend_price"], results[2]["regular_price"]), ("0.02", "0.03"))

    def test_apps_identify_bad_input(self):
        zero = dict.fromkeys(INPUT_LABELS, "0")
        invalid = [("material_g", "-1"), ("power_w", ""), ("print_hours", None), ("labor_yuan", "NaN")]
        self.assertEqual(self.evaluate([dict(zero, **{key: value}) for key, value in invalid]),
                         [{"invalidField": key} for key, _ in invalid])

    def test_overprecise_intermediate_is_rejected(self):
        zero = dict.fromkeys(INPUT_LABELS, "0")
        order = dict(zero, material_g="0." + "3" * 40, material_yuan_per_kg="0." + "7" * 40)
        with self.assertRaises(ValueError):
            calculate_quote(order)
        self.assertNotIn("regular_price", self.evaluate([order])[0])
