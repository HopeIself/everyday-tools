from typing import Literal, TypedDict


# 字段顺序也是终端录入顺序。百分数以 10 表示 10%。
INPUT_LABELS = {
    "material_g": "用料（克）",
    "material_yuan_per_kg": "材料单价（元/千克）",
    "material_loss_percent": "材料附加损耗（%）",
    "print_hours": "打印时长（小时）",
    "machine_yuan_per_hour": "机器使用费（元/小时）",
    "power_w": "平均功率（瓦）",
    "electricity_yuan_per_kwh": "电价（元/千瓦时）",
    "labor_yuan": "人工费（元）",
    "other_yuan": "其他费用（元）",
    "markup_percent": "成本加价率（%）",
}


class QuoteResult(TypedDict):
    """v1 金额均为以元计、保留两位小数的字符串。"""

    currency: Literal["CNY"]
    material_cost: str
    material_loss_cost: str
    machine_cost: str
    electricity_cost: str
    labor_cost: str
    other_cost: str
    total_cost: str
    friend_price: str
    regular_price: str
