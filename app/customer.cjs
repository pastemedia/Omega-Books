const { ipcRenderer } = require("electron");
ipcRenderer.on("bill", (_, data) => {
  const el = (s) => document.querySelector(s);
  const cash = (n) =>
    "₹" +
    (n / 100).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const row = (target, label, value) => {
    const name = document.createElement("span"),
      price = document.createElement("b");
    name.textContent = label;
    price.textContent = cash(value);
    target.replaceChildren(name, price);
  };
  el("header").textContent = data.name;
  const list = el("main");
  list.replaceChildren();
  if (!data.lines.length || data.saved) {
    const h = document.createElement("h1");
    h.textContent = data.saved ? "Thank you" : "Welcome";
    list.append(h);
  }
  for (const l of data.lines) {
    const r = document.createElement("div");
    row(r, l.qty + " × " + l.name, l.total);
    list.append(r);
  }
  list.scrollTop = list.scrollHeight;
  el("small").textContent = data.lines.length
    ? [
        data.saved || "",
        !data.saved && data.discount ? "Discount " + cash(data.discount) : "",
        "GST " + cash(data.tax),
        !data.saved && data.gift ? "Gift voucher " + cash(data.gift) : "",
        data.paid != null
          ? data.saved
            ? data.paid > data.total
              ? "Change " + cash(data.paid - data.total)
              : ""
            : "Tendered " +
              cash(data.paid - (data.gift || 0)) +
              (data.paid < data.total
                ? "   ·   Due " + cash(data.total - data.paid)
                : "   ·   Change " + cash(data.paid - data.total))
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  el("footer").style.display = data.lines.length ? "flex" : "none";
  row(el("footer"), "Total", data.total);
});
