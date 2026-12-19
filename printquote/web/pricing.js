(function (root, createPricing) {
  if (typeof module === "object" && module.exports) {
    module.exports = createPricing(require("./vendor/big.js"));
  } else {
    root.QuotePricing = createPricing(root.Big);
  }
})(typeof self === "undefined" ? globalThis : self, function (Big) {
  "use strict";

  const groups = [
    { title: "材料", icon: "material", fields: [
      ["material_g", "用料重量", "g"],
      ["material_yuan_per_kg", "材料单价", "元/kg"],
      ["material_loss_percent", "附加损耗", "%"]
    ] },
    { title: "打印机", icon: "machine", fields: [
      ["print_hours", "打印时长", "h"],
      ["machine_yuan_per_hour", "机器费率", "元/h"],
      ["power_w", "平均功率", "W"],
      ["electricity_yuan_per_kwh", "电价", "元/kWh"]
    ] },
    { title: "人工与定价", icon: "pricing", fields: [
      ["labor_yuan", "人工费", "元"],
      ["other_yuan", "其他费用", "元"],
      ["markup_percent", "成本加价率", "%"]
    ] }
  ];

  const costs = [
    ["material_cost", "原料费", "#bd5436"],
    ["material_loss_cost", "材料损耗", "#efa983"],
    ["machine_cost", "机器使用费", "#376b64"],
    ["electricity_cost", "电费", "#87b5a4"],
    ["labor_cost", "人工费", "#b49b62"],
    ["other_cost", "其他费用", "#8795a6"]
  ];

  function inputError(field, message) {
    const error = new Error(message);
    error.field = field;
    return error;
  }

  function readInput(order, field) {
    const value = order[field];
    let text = value == null ? "" : String(value).trim();
    if (!text) throw inputError(field, "请填写数值");
    if (text.startsWith("+")) text = text.slice(1);
    let number;
    try {
      number = new Big(text);
    } catch (error) {
      throw inputError(field, "请输入有效数字");
    }
    if (number.lt(0)) throw inputError(field, "数值需要大于或等于零");
    if (text.length > 128 || Math.abs(number.e) > 256) {
      throw inputError(field, "数值超出可计算范围");
    }
    return number;
  }

  function money(number) {
    const rounded = number.round(2, Big.roundHalfUp);
    if (rounded.e > 61) throw new Error("订单金额超出可计算范围");
    return rounded.toFixed(2);
  }

  // The Python reference accepts only exact intermediate operations at precision 64.
  function exact(number) {
    if (!number.prec(64, Big.roundDown).eq(number)) {
      throw new Error("订单数值或小数精度超出可计算范围");
    }
    return number;
  }

  function calculateQuote(order) {
    const v = {};
    for (const group of groups) {
      for (const [field] of group.fields) v[field] = readInput(order, field);
    }
    const material = exact(v.material_g.times(v.material_yuan_per_kg)).times("0.001");
    const kwh = exact(v.print_hours.times(v.power_w)).times("0.001");
    const parts = {
      material_cost: money(material),
      material_loss_cost: money(exact(material.times(v.material_loss_percent)).times("0.01")),
      machine_cost: money(exact(v.print_hours.times(v.machine_yuan_per_hour))),
      electricity_cost: money(exact(kwh.times(v.electricity_yuan_per_kwh))),
      labor_cost: money(v.labor_yuan),
      other_cost: money(v.other_yuan)
    };
    const total = Object.values(parts).reduce((sum, amount) => sum.plus(amount), new Big(0));
    const totalText = money(total);
    const factor = exact(exact(v.markup_percent.times("0.01")).plus(1));
    const regular = money(exact(total.times(factor)));
    return Object.assign({ currency: "CNY" }, parts, {
      total_cost: totalText, friend_price: totalText, regular_price: regular
    });
  }

  function formatQuote(result) {
    const lines = ["3D打印报价"];
    for (const [key, label] of costs) lines.push(label + "：¥" + result[key]);
    lines.push("成本合计：¥" + result.total_cost);
    lines.push("成本价：¥" + result.friend_price);
    lines.push("加价报价：¥" + result.regular_price);
    lines.push("计费说明：成本价不含加价，报价按设定的成本加价率计算。");
    return lines.join("\n");
  }
  return { groups, costs, calculateQuote, formatQuote };
});
