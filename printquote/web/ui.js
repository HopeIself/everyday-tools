(() => {
  "use strict";
  const { groups, costs, calculateQuote, formatQuote } = window.QuotePricing;
  const byId = (id) => document.getElementById(id);
  const form = byId("order");
  const page = document.querySelector("main");
  const sample = JSON.parse(byId("example-data").textContent);
  const storageKey = "printquote.order.v1";
  const inputs = {};
  const costValues = {};
  let result = null;
  let undoOrder = null;
  let toastTimer;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  for (const group of groups) {
    const section = element("section", "field-group");
    const title = element("h3", "group-title");
    const icon = element("i", "group-icon " + group.icon);
    icon.setAttribute("aria-hidden", "true");
    title.append(icon, document.createTextNode(group.title));
    const grid = element("div", "fields" + (group.fields.length === 4 ? " four" : ""));
    for (const [key, name, unit] of group.fields) {
      const field = element("label", "field");
      const input = element("input");
      input.id = key;
      input.name = key;
      input.type = "text";
      input.inputMode = "decimal";
      input.maxLength = 128;
      input.spellcheck = false;
      field.htmlFor = key;
      const suffix = element("span", "unit", unit);
      const box = element("span", "input-box");
      box.append(input, suffix);
      const error = element("span", "field-error");
      error.id = key + "-error";
      error.hidden = true;
      input.setAttribute("aria-label", name + "（" + unit + "）");
      input.setAttribute("aria-describedby", error.id);
      field.append(element("span", "field-name", name), box, error);
      grid.append(field);
      inputs[key] = input;
    }
    section.append(title, grid);
    form.append(section);
  }

  for (const [key, label, color] of costs) {
    const item = element("li");
    const swatch = element("span", "swatch");
    swatch.style.setProperty("--swatch", color);
    const amount = element("span", "value", "—");
    item.append(swatch, element("span", "", label), amount);
    byId("cost-list").append(item);
    costValues[key] = amount;
  }

  function orderFromForm() {
    const order = {};
    for (const [key, input] of Object.entries(inputs)) order[key] = input.value;
    return order;
  }
  function populate(values) {
    for (const [key, input] of Object.entries(inputs)) input.value = String(values[key]);
  }
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && Object.keys(inputs).every((key) => typeof saved[key] === "string")) {
        populate(saved);
        byId("draft-status").textContent = "已保存到本机";
        return;
      }
    } catch (error) { /* Storage is optional. */ }
    populate(sample);
    byId("draft-status").textContent = "示例订单";
  }
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(orderFromForm()));
      byId("draft-status").textContent = "已保存到本机";
    } catch (error) {
      byId("draft-status").textContent = "当前会话";
    }
  }

  function updateRing() {
    const total = result ? Number(result.total_cost) : 0;
    const stops = [];
    const labels = [];
    let previous = 0;
    for (const [key, label, color] of costs) {
      costValues[key].textContent = result ? result[key] : "—";
      if (!result || !total || Number(result[key]) === 0) continue;
      const share = Number(result[key]) / total * 100;
      const end = previous + share;
      stops.push(color + " " + previous + "% " + end + "%");
      labels.push(label + " " + share.toFixed(1) + "%");
      previous = end;
    }
    const ring = byId("ring");
    ring.style.background = stops.length ? "conic-gradient(" + stops.join(",") + ")" : "#e6e7df";
    ring.setAttribute("aria-label", labels.length ? labels.join("，") : (result ? "总成本为零" : "请检查订单参数"));
    byId("total-cost").textContent = result ? "¥" + result.total_cost : "—";
    byId("total-cost").classList.toggle("long", !!result && result.total_cost.length > 8);
  }

  function render() {
    const order = orderFromForm();
    for (const input of Object.values(inputs)) {
      input.closest(".field").classList.remove("invalid");
      input.removeAttribute("aria-invalid");
      byId(input.id + "-error").hidden = true;
    }
    let message = "";
    try {
      result = calculateQuote(order);
      message = "按成本加价 " + order.markup_percent.trim() + "%";
    } catch (error) {
      result = null;
      message = error.field ? "请检查订单参数" : error.message;
      if (error.field) {
        const input = inputs[error.field];
        input.closest(".field").classList.add("invalid");
        input.setAttribute("aria-invalid", "true");
        const hint = byId(error.field + "-error");
        hint.textContent = error.message;
        hint.hidden = false;
      }
    }
    byId("regular-price").textContent = result ? result.regular_price : "—";
    byId("friend-price").textContent = result ? result.friend_price : "—";
    byId("mobile-price").textContent = result ? "¥" + result.regular_price : "—";
    byId("mobile-price").previousElementSibling.textContent = result ? "加价报价" : message;
    byId("regular-price").parentElement.classList.toggle("long", !!result && result.regular_price.length > 9);
    byId("markup-note").textContent = message;
    byId("copy").disabled = !result;
    updateRing();
  }

  function toast(text, allowUndo) {
    clearTimeout(toastTimer);
    const box = byId("toast");
    box.querySelector("span").textContent = text;
    byId("undo").hidden = !allowUndo;
    box.hidden = false;
    toastTimer = setTimeout(() => { box.hidden = true; }, allowUndo ? 5500 : 2400);
  }
  form.addEventListener("input", () => {
    undoOrder = null;
    byId("toast").hidden = true;
    render();
    save();
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  byId("example").addEventListener("click", () => {
    const old = orderFromForm();
    const changed = Object.keys(old).some((key) => old[key] !== String(sample[key]));
    undoOrder = changed ? old : null;
    populate(sample);
    render();
    save();
    toast("已载入示例订单", changed);
  });
  byId("undo").addEventListener("click", () => {
    if (!undoOrder) return;
    populate(undoOrder);
    undoOrder = null;
    render();
    save();
    toast("已恢复刚才的订单");
  });

  function showPane(pane) {
    page.dataset.pane = pane;
    for (const button of document.querySelectorAll(".mobile-tabs button")) {
      button.setAttribute("aria-pressed", String(button.dataset.show === pane));
    }
    window.scrollTo(0, 0);
  }
  for (const button of document.querySelectorAll("[data-show]")) {
    button.addEventListener("click", () => showPane(button.dataset.show));
  }
  window.returnToParameters = () => {
    if (!window.matchMedia("(max-width: 800px)").matches || page.dataset.pane !== "results") return false;
    showPane("parameters");
    return true;
  };
  const windowsBridge = window.chrome && window.chrome.webview;
  if (windowsBridge) {
    windowsBridge.addEventListener("message", (event) => {
      toast(event.data === "copied" ? "报价已复制" : "复制失败，请重试");
    });
  }
  byId("copy").addEventListener("click", async () => {
    if (!result) return;
    const text = formatQuote(result);
    try {
      if (window.PrintQuoteAndroid) {
        if (!window.PrintQuoteAndroid.copyQuote(text)) throw new Error("clipboard");
      } else if (windowsBridge) {
        windowsBridge.postMessage(text);
        return;
      } else {
        await navigator.clipboard.writeText(text);
      }
      toast("报价已复制");
    } catch (error) { toast("复制失败，请重试"); }
  });

  // A stack of filament perimeters; the cost chart is drawn separately from actual prices.
  const canvas = byId("filament");
  const pen = canvas.getContext("2d");
  if (pen) {
    pen.lineWidth = 1.08;
    for (let layer = 0; layer < 26; layer++) {
      pen.beginPath();
      const size = 1 + .13 * Math.cos(layer / 25 * Math.PI * 2);
      for (let step = 0; step <= 150; step++) {
        const angle = step / 150 * Math.PI * 2;
        const ripple = 1 + .11 * Math.cos(angle * 7 + layer * .055);
        const x = 136 + Math.cos(angle) * 68 * size * ripple;
        const y = 123 - layer * 2.7 + Math.sin(angle) * 24 * size * ripple;
        if (step) pen.lineTo(x, y); else pen.moveTo(x, y);
      }
      pen.strokeStyle = "rgba(231,186,127," + (.30 + layer / 70) + ")";
      pen.stroke();
    }
  }
  restore();
  render();
})();
