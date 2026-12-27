import { uid, paise, warehouses } from "./model";
import { validDay } from "./finance";
import { gst as checkGstin, uqcCode } from "./gst-export";
export const fields = {
  items:
    "name sku barcode category price cost stock unit rate hsn warehouse batch expiry service".split(
      " ",
    ),
  parties: "name type phone gst address limit".split(" "),
};
const aliases = {
  itemname: "name",
  productname: "name",
  partyname: "name",
  customername: "name",
  suppliername: "name",
  itemcode: "sku",
  sellingprice: "price",
  saleprice: "price",
  purchaseprice: "cost",
  openingstock: "stock",
  taxrate: "rate",
  gstrate: "rate",
  gstin: "gst",
  creditlimit: "limit",
  mobile: "phone",
  hsncode: "hsn",
  partytype: "type",
};
function normalizeDate(raw: string) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (validDay(s)) return s;
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  return s;
}
export function preview(db, kind, grid) {
  const inventory = kind === "items",
    cols = fields[kind];
  if (!grid.length || grid.length > 10001)
    throw Error("Use a header and up to 10,000 rows");
  const keys = grid[0].map((c) => {
    const k = String(c ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    return aliases[k] || k;
  });
  const missing = (
    inventory ? ["name", "sku", "price"] : ["name", "type"]
  ).filter((k) => !keys.includes(k));
  if (missing.length) throw Error("Missing columns · " + missing.join(", "));
  if (cols.some((k) => keys.indexOf(k) !== keys.lastIndexOf(k)))
    throw Error("Duplicate columns");
  const ids = new Set<string>();
  function reserve(r) {
    const values = (
      inventory
        ? [r.sku, r.barcode]
        : ["name:" + r.name, r.gst && "gst:" + r.gst]
    )
      .filter(Boolean)
      .map((x) => String(x).trim().toUpperCase());
    if (values.some((x) => ids.has(x))) return false;
    values.forEach((x) => ids.add(x));
    return true;
  }
  db[kind].forEach(reserve);
  const siteList = inventory ? warehouses(db) : [];
  const records = [],
    errors = [];
  grid.slice(1).forEach((row, i) => {
    if (!row?.some((c) => String(c ?? "").trim())) return;
    try {
      const r: any = { id: uid() };
      for (const k of cols) {
        const cell = row[keys.indexOf(k)];
        r[k] =
          cell instanceof Date
            ? cell.toISOString().slice(0, 10)
            : String(cell ?? "").trim();
      }
      function number(k, digits = 2) {
        const s = (r[k] || "0")
            .replace(/^₹\s*/i, "")
            .replaceAll(",", "")
            .trim(),
          n = Number(s);
        if (
          !/^\d+(\.\d+)?$/.test(s) ||
          (s.split(".")[1]?.length || 0) > digits ||
          n > 1e10
        )
          throw Error("Invalid " + k);
        return n;
      }
      if (!r.name) throw Error("Missing name");
      if (inventory) {
        if (!r.sku || !r.price) throw Error("Missing SKU or price");
        r.price = paise(number("price"));
        r.cost = paise(number("cost"));
        r.rate = number("rate");
        r.stock = number("stock", 3);
        r.expiry = normalizeDate(r.expiry);
        if (r.rate > 100 || (r.expiry && !validDay(r.expiry)))
          throw Error("Check tax rate (0–100) or expiry date");
        if (!/^(yes|no|true|false|1|0)?$/i.test(r.service))
          throw Error("Use yes or no for service");
        r.service = /^(true|yes|1)$/i.test(r.service);
        if (r.service && r.stock) throw Error("Services cannot have stock");
        r.unit ||= r.service ? "service" : "pcs";
        if (!r.service && r.hsn && !/^(?:\d{4}|\d{6}|\d{8})$/.test(r.hsn))
          throw Error("HSN must be 4, 6 or 8 digits");
        if (!r.service && r.unit && !uqcCode(r.unit, false))
          throw Error(`Invalid GST unit '${r.unit}' (use e.g. pcs, kgs, ltr, box, pac)`);
        if (r.warehouse) {
          const wh = siteList.find(
            (s) =>
              s.id.toLowerCase() === r.warehouse.toLowerCase() ||
              s.name.toLowerCase() === r.warehouse.toLowerCase(),
          );
          if (!wh)
            throw Error(
              `Unknown warehouse '${r.warehouse}'. Create it in Warehouses first.`,
            );
          if (wh.id && r.stock > 0) r.locations = { [wh.id]: r.stock };
          r.warehouse = wh.name;
        }
      } else {
        r.type = ["Customer", "Supplier", "Both"].find(
          (t) => t.toLowerCase() === r.type.toLowerCase(),
        );
        if (!r.type) throw Error("Use Customer, Supplier or Both");
        r.limit = number("limit");
        r.gst = r.gst.toUpperCase();
        if (r.gst) checkGstin(r.gst);
      }
      if (!reserve(r))
        throw Error(
          inventory ? "Duplicate SKU or barcode" : "Duplicate name or GSTIN",
        );
      records.push(r);
    } catch (e) {
      errors.push([i + 2, e.message]);
    }
  });
  if (!records.length && !errors.length) throw Error("No data rows");
  return {
    records,
    errors,
    ignored: keys.filter((k) => k && !cols.includes(k)),
  };
}
