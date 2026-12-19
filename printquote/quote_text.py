import re
from collections.abc import Mapping

from contract import QuoteResult


SUMMARY_ROWS = (
    ("total_cost", "成本合计"),
    ("friend_price", "成本价"),
    ("regular_price", "加价报价"),
)


def format_quote(result: Mapping[str, str]) -> str:
    missing = QuoteResult.__required_keys__.difference(result)
    if missing:
        raise ValueError(f"报价结果缺少字段 {', '.join(sorted(missing))}")
    if result["currency"] != "CNY":
        raise ValueError("报价币种应为 CNY")
    for field in sorted(QuoteResult.__required_keys__ - {"currency"}):
        amount = result[field]
        if not isinstance(amount, str) or not re.fullmatch(r"[0-9]+\.[0-9]{2}", amount):
            raise ValueError(f"{field} 应为保留两位小数的金额字符串")

    lines = ["3D打印报价"]
    for field, label in SUMMARY_ROWS:
        lines.append(f"{label}：¥{result[field]}")
    lines.append("计费说明：成本价不含加价，报价按设定的成本加价率计算。")
    return "\n".join(lines)
