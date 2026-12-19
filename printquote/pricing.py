from collections.abc import Mapping
from decimal import (
    Decimal,
    DecimalException,
    Inexact,
    InvalidOperation,
    ROUND_HALF_UP,
    localcontext,
)

from contract import INPUT_LABELS, QuoteResult


CENT = Decimal("0.01")


def _read_value(inputs: Mapping[str, object], field: str) -> Decimal:
    label = INPUT_LABELS[field]
    raw = inputs.get(field)
    if raw is None or str(raw).strip() == "":
        raise ValueError(f"请填写{label} [{field}]")
    try:
        value = Decimal(str(raw).strip())
    except InvalidOperation:
        raise ValueError(f"{label}需要填写数字 [{field}]") from None
    if not value.is_finite() or value < 0:
        raise ValueError(f"{label}需要填写大于或等于零的有限数值 [{field}]")
    return value.copy_abs()


def _to_cents(value: Decimal) -> Decimal:
    with localcontext() as rounding:
        rounding.traps[Inexact] = False
        return value.quantize(CENT, rounding=ROUND_HALF_UP)


def calculate_quote(inputs: Mapping[str, object]) -> QuoteResult:
    if not isinstance(inputs, Mapping):
        raise ValueError("请输入包含订单字段的 JSON 对象")
    data = {field: _read_value(inputs, field) for field in INPUT_LABELS}
    try:
        with localcontext() as arithmetic:
            arithmetic.prec = 64
            # 只在约定的取分步骤允许舍入。超出可精确计算的范围时报告输入错误。
            arithmetic.traps[Inexact] = True
            raw_material = data["material_g"] * data["material_yuan_per_kg"] / 1000
            material = _to_cents(raw_material)
            loss = _to_cents(raw_material * data["material_loss_percent"] / 100)
            hours = data["print_hours"]
            machine = _to_cents(hours * data["machine_yuan_per_hour"])
            kwh = hours * data["power_w"] / 1000
            electricity = _to_cents(kwh * data["electricity_yuan_per_kwh"])
            labor = _to_cents(data["labor_yuan"])
            other = _to_cents(data["other_yuan"])
            total = material + loss + machine + electricity + labor + other
            regular = _to_cents(total * (1 + data["markup_percent"] / 100))
    except DecimalException:
        raise ValueError("订单数值或小数精度超出计算范围") from None

    return QuoteResult(
        currency="CNY",
        material_cost=str(material),
        material_loss_cost=str(loss),
        machine_cost=str(machine),
        electricity_cost=str(electricity),
        labor_cost=str(labor),
        other_cost=str(other),
        total_cost=str(total),
        friend_price=str(total),
        regular_price=str(regular),
    )
