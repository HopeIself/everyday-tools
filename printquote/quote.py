import argparse
import json
import sys
from pathlib import Path

from contract import INPUT_LABELS
from pricing import calculate_quote
from quote_text import format_quote


def main() -> int:
    parser = argparse.ArgumentParser(description="计算一笔 3D 打印订单的成本和两种报价")
    parser.add_argument(
        "order_file", nargs="?", type=Path, metavar="订单.json",
        help="订单文件，省略时在终端逐项录入",
    )
    args = parser.parse_args()
    try:
        if args.order_file is None:
            print("逐项输入订单。百分数请填 10 表示 10%，没有的费用请填 0。")
            inputs = {field: input(f"{label}：") for field, label in INPUT_LABELS.items()}
        else:
            with args.order_file.open(encoding="utf-8-sig") as source:
                inputs = json.load(source, parse_float=str, parse_int=str)
        print(format_quote(calculate_quote(inputs)))
    except EOFError:
        print("订单录入中断，请填写全部字段。", file=sys.stderr)
        return 2
    except (OSError, ValueError) as error:
        print(f"无法生成报价：{error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
