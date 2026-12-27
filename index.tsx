import { procurementIndex, fulfilmentIndex } from "./model";
import { Supply } from "./gst-ui";
import { irpPreview } from "./model";
import { Migration } from "./migration-ui";
import { Fulfilment } from "./fulfilment";
import { fulfil, salesProgress, collections } from "./model";
import { Jobs } from "./jobs";
import { jobAction } from "./model";
import { Buying } from "./buying";
import { buyingAction, orderStatus } from "./model";
import { Rewards, Offers } from "./rewards";
import { quote, rewardAction } from "./model";
import { Drawer } from "./drawer";
import { activeShift, shiftAction } from "./model";
import { Tags } from "./tracking";
import { Warehouses } from "./warehouses";
import { tier, available, warehouses, distribute, reprice } from "./model";
import { Accounts } from "./accounts";
import { bankAction, bankNames } from "./banking";
import { Banking } from "./banking-ui";
import { financeAction } from "./finance";
import Papa from "papaparse";
import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import { Designer, sample, dimensions } from "./printing";
import * as I from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { version as appVersion } from "./app/package.json";
import {
  date,
  uid,
  money as M,
  paise,
  sum,
  types,
  cash,
  blank,
  calculate,
  printOptions,
  applyLayouts,
  printPapers,
  printThemes,
  tenderTotals,
  orderAction,
  kitchenChanges,
  splitOrder,
  guardTable,
  diningTable,
  production,
  stockHistory,
  post,
  fresh,
  balances,
  payable,
} from "./model";
const desk = (window as any).desk,
  $ = (s: string) => document.querySelector<HTMLElement>(s);
const icons: any = {
  Overview: I.LayoutDashboard,
  "Point of sale": I.ScanLine,
  Drawer: I.Wallet,
  Rewards: I.Gift,
  Sales: I.ReceiptText,
  Fulfilment: I.Truck,
  Purchases: I.ShoppingBag,
  Procurement: I.ClipboardCheck,
  Inventory: I.Package,
  Warehouses: I.Warehouse,
  Parties: I.Users,
  Payments: I.Wallet,
  Expenses: I.Banknote,
  Manufacturing: I.Factory,
  Restaurant: I.Utensils,
  Reports: I.ChartNoAxesCombined,
  Accounts: I.BookOpen,
  Banking: I.Landmark,
  Migration: I.FileSpreadsheet,
  GST: I.Landmark,
  Settings: I.Settings,
};
const pages = Object.keys(icons),
  pos = pages[1],
  papers = printPapers,
  templates = printThemes,
  methods = ["Cash", "UPI", "Card", "Bank", "Credit"];
const searchText = (v) =>
  [v.name, v.sku, v.barcode, v.phone, v.no, v.person?.name, v.kind, v.category]
    .join(" ")
    .toLowerCase();
function filter(a, q) {
  const needle = q.trim().toLowerCase();
  return needle ? a.filter((v) => searchText(v).includes(needle)) : a;
}
const time = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(d && d.slice(0, 4) !== date().slice(0, 4) ? { year: "2-digit" } : {}),
  });
function Thumb({ i }) {
  return (
    <span className="thumb">
      {i.img ? (
        <img src={i.img} alt={i.name || ""} />
      ) : i.service ? (
        <I.Wrench />
      ) : (
        <I.Package />
      )}
    </span>
  );
}
function Form({ v, set, fields }: any) {
  return (
    <div className="form">
      {fields.map(([key, title, type = "text", more = {}]: any) => {
        const isReq = !!more.required;
        let attrs = {
          value: v[key] ?? "",
          onChange: (e) =>
            set({
              ...v,
              [key]:
                type === "checkbox"
                  ? e.target.checked
                  : type === "number"
                    ? e.target.value === ""
                      ? ""
                      : +e.target.value
                    : e.target.value,
            }),
          ...more,
        };
        return (
          <label key={key}>
            {title}
            {isReq ? " *" : ""}
            {Array.isArray(type) ? (
              <select aria-label={title} {...attrs}>
                {type.map((a) =>
                  Array.isArray(a) ? (
                    <option key={a[0]} value={a[0]}>
                      {a[1]}
                    </option>
                  ) : (
                    <option key={a}>{a}</option>
                  ),
                )}
              </select>
            ) : (
              <input
                aria-label={title}
                min={type === "number" ? 0 : undefined}
                step="any"
                type={type}
                checked={!!v[key]}
                {...attrs}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
function Picture({ v, set, k = "img", onError }: any) {
  return (
    <div>
      <label>
        {k === "img"
          ? "Upload image"
          : k === "logo"
            ? "Company logo"
            : "Signature"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => {
            const f = e.target.files[0];
            if (!f) return;
            const notify = (m) => (onError ? onError(m, true) : alert(m));
            if (
              !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
                f.type,
              ) ||
              f.size > 10000000
            )
              return notify("Choose a JPEG, PNG, GIF or WebP under 10 MB.");
            let img = new Image();
            img.onerror = () => {
              URL.revokeObjectURL(img.src);
              notify("Unable to read image");
            };
            img.onload = () => {
              let c = document.createElement("canvas"),
                r = Math.min(1, 320 / Math.max(img.width, img.height));
              c.width = img.width * r;
              c.height = img.height * r;
              c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
              set({ ...v, [k]: c.toDataURL("image/webp", 0.9) });
              URL.revokeObjectURL(img.src);
            };
            img.src = URL.createObjectURL(f);
          }}
        />
      </label>
      {v[k] && (
        <div className="row" style={{ marginTop: 8, justifyContent: "flex-start" }}>
          <img
            src={v[k]}
            alt="Preview"
            style={{ width: 52, height: 52, objectFit: "contain", borderRadius: 8, border: "1px solid var(--border)" }}
          />
          <button type="button" onClick={() => set({ ...v, [k]: "" })}>
            Remove image
          </button>
        </div>
      )}
    </div>
  );
}
function Table({ heads, rows, click, pageSize = 100 }: any) {
  const [limit, setLimit] = React.useState(pageSize);
  React.useEffect(() => {
    setLimit(pageSize);
  }, [rows.length, pageSize]);
  const shown = rows.length > limit ? rows.slice(0, limit) : rows;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {heads.map((h, idx) => (
              <th key={h + "-" + idx}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row, i) => (
            <tr
              key={i}
              tabIndex={click ? 0 : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  click?.(i);
                }
              }}
              onClick={() => click?.(i)}
            >
              {row.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No records yet</p>}
      {rows.length > limit && (
        <div className="row tableMeta">
          <span>
            Showing {shown.length} of {rows.length}
          </span>
          <button type="button" onClick={() => setLimit(limit + pageSize)}>
            Show more
          </button>
        </div>
      )}
    </div>
  );
}
function csv(rows, name = "") {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((r) =>
              r
                .map((v) =>
                  typeof v === "number"
                    ? String(v)
                    : '"' +
                      String(v ?? "")
                        .replace(/^\s*[=+@-]/, "'$&")
                        .replaceAll('"', '""') +
                      '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  const slug = name
    ? "-" + String(name).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "")
    : "";
  a.download = "Omega Books" + slug + "-" + date() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const delta = (d) =>
  (({ Sale: 1, Purchase: -1, "Sales return": -1, "Purchase return": 1 })[
    d.kind
  ] || 0) *
    (d.total - d.paid) +
  (d.kind === "Receipt"
    ? -d.total
    : d.kind === "Supplier payment"
      ? d.total
      : 0);
function App() {
  const [maxList, more] = state(100);
  const [prefs, G] = state<any>({}),
    [compact, Z] = state(localStorage.density === "compact"),
    [bindings, Y] = state(JSON.parse(localStorage.shortcuts || "{}"));
  const [network, setNetwork] = state(""),
    [offline, setOffline] = state(false);
  const [location, setLocation] = state("");
  const [showBill, display] = state(false),
    [lastSale, receipt] = state<any>(null);
  const [username, setUsername] = state("");
  const [demo, setDemo] = state(false);
  const [db, D] = state<any>(),
    [page, P] = state("Overview"),
    [popup, B] = state(""),
    [q, Q] = state(""),
    [x, X] = state(blank()),
    [v, V] = state<any>({}),
    [role, R] = state("Owner"),
    [companies, C] = state<string[]>([]),
    [selected, S] = state(0),
    [view, W] = state("Grid"),
    [category, A] = state("All"),
    [msg, H] = state(""),
    [msgErr, setMsgErr] = state(false),
    [theme, T] = state(localStorage.theme || "System"),
    [printers, J] = state([]),
    [period, U] = state(7),
    [range, F] = state({ from: "", to: "" }),
    [history, L] = state([]),
    [locked, setLocked] = state(false);
  let timer = React.useRef<any>(null),
    busy = React.useRef(false),
    lanCreds = React.useRef<any>(null);
  function flash(t, isError?) {
    const err = isError ?? t instanceof Error;
    H(String(t?.message || t));
    setMsgErr(err);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => H(""), err ? 8000 : 4000);
  }
  async function run(fn) {
    try {
      await fn();
    } catch (e) {
      flash(e, true);
    }
  }
  async function open(id = "Demo", user = "Demo", pw = "", create = false) {
    let data =
      create || id === "Demo"
        ? fresh(id === "Demo" ? "Orbit Electronics" : id, id === "Demo")
        : undefined;
    if (create) {
      const industry = v.industry || "Retail";
      data.settings = {
        ...data.settings,
        industry,
        state: v.state?.trim() || "",
        tax: v.tax || "Regular",
        gst: v.gst?.trim().toUpperCase() || "",
        paper: v.paper || (industry === "Restaurant" ? "80 mm" : "A4"),
        restaurant: industry === "Restaurant",
        manufacturing: industry === "Manufacturer",
      };
    }
    let recoveryCode = "";
    if (desk) {
      const joining = v.lan === true && !create && id !== "Demo";
      let r = joining
        ? await desk("lanJoin", v.code, user, pw)
        : await desk("open", id, user, pw, data);
      lanCreds.current = joining ? { code: v.code, user, pw } : null;
      recoveryCode = r.recoveryCode || "";
      setNetwork(joining ? "LAN staff" : "");
      setOffline(false);
      data = r.data;
      R(r.role);
      setUsername(r.user);
      V({});
      setLocation(r.role === "Owner" ? await desk("location") : "");
      desk("printers").then(J).catch(flash);
    } else data = JSON.parse(localStorage.books || "null") || data;
    display(false);
    receipt(null);
    setDemo(id === "Demo");
    setLocked(false);
    L([]);
    D(data);
    P("Overview");
    X(blank());
    Q("");
    A("All");
    F({ from: "", to: "" });
    if (recoveryCode) modal("Recovery code", { code: recoveryCode });
    else B("");
  }
  async function reconnectLan() {
    if (!desk || !lanCreds.current) return login();
    try {
      const { code, user, pw } = lanCreds.current;
      const r = await desk("lanJoin", code, user, pw);
      setOffline(false);
      setNetwork("LAN staff");
      D(r.data);
      R(r.role);
      setUsername(r.user);
      flash("Reconnected to LAN host");
    } catch (e) {
      flash(e, true);
      login();
    }
  }
  async function login() {
    if (
      network === "LAN host" &&
      !confirm("LAN sharing is active. Signing out will disconnect all staff terminals. Continue?")
    )
      return;
    if (
      db &&
      (x.lines.length || x.amount) &&
      !confirm(
        "Sign out and discard the active draft? Use F6 first to hold it.",
      )
    )
      return;
    lanCreds.current = null;
    display(false);
    receipt(null);
    let list = desk ? await desk("list") : [];
    setNetwork("");
    setOffline(false);
    setLocked(false);
    C(list);
    D(null);
    G({});
    X(blank());
    V({ company: list.find((i) => i !== "Demo") || "Demo", user: "Owner" });
    B("Company");
  }
  effect(() => {
    const off = (window as any).onDisplayClosed?.(() => display(false));
    return () => off?.();
  }, []);
  effect(() => {
    run(async () => {
      if (desk && (await desk("list")).some((n) => n !== "Demo")) await login();
      else await open();
    });
  }, []);
  effect(() => {
    if (!network || !db || !desk) return;
    let cancelled = false,
      running = false;
    const timer = setInterval(async () => {
      if (running || busy.current) return;
      running = true;
      try {
        const result = await desk("sync", db.rev, true);
        if (cancelled || busy.current) return;
        setOffline(false);
        if ((result.data || result.changes) && !popup) {
          const updated = result.data || applySales(db, result.changes);
          D((current) => (current === db ? updated : current));
        }
      } catch {
        if (!cancelled) setOffline(true);
      } finally {
        running = false;
      }
    }, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [network, db, popup]);
  async function applyFulfil(op) {
    if (busy.current) return;
    busy.current = true;
    try {
      const next = desk
        ? await desk("fulfil", db.rev, op)
        : fulfil(db, op, username || "Demo", role);
      if (!desk) localStorage.books = JSON.stringify(next);
      D(next);
      flash("Fulfilment updated");
      return next;
    } catch (e) {
      flash(e);
    } finally {
      busy.current = false;
    }
  }
  function startReceipt(party, target, amount) {
    if (
      (x.lines.length || x.amount) &&
      !confirm("Replace current draft? Hold it first to keep it.")
    )
      return;
    X({ ...blank("Receipt"), party, target, amount: amount / 100 });
    go(pos);
  }
  async function applyJob(op) {
    if (busy.current) return;
    busy.current = true;
    try {
      const next = desk
        ? await desk("jobs", db.rev, op)
        : jobAction(db, op, username || "Demo", role);
      if (!desk) localStorage.books = JSON.stringify(next);
      D(next);
      flash("Production updated");
      return next;
    } catch (e) {
      flash(e);
    } finally {
      busy.current = false;
    }
  }
  async function applyBuying(op) {
    if (busy.current) return false;
    busy.current = true;
    try {
      const next = desk
        ? await desk("buying", db.rev, op)
        : buyingAction(db, op, username || "Demo", role);
      if (!desk) localStorage.books = JSON.stringify(next);
      D(next);
      flash("Procurement updated");
      return true;
    } catch (e) {
      flash(e);
      return false;
    } finally {
      busy.current = false;
    }
  }
  function draftOrder(i, offer, qty, site) {
    if (
      (x.lines.length || x.amount) &&
      !confirm("Replace current draft? Hold it first to keep it.")
    )
      return;
    const { img, lots, locations, ...rest } = i;
    const price = offer
      ? Math.round(
          offer.price *
            (s.inclusive && s.tax === "Regular" ? 1 + i.rate / 100 : 1),
        )
      : i.cost;
    X({
      ...blank("Purchase order"),
      site,
      party: offer?.party || "",
      lines: [{ ...rest, qty, price }],
    });
    go(pos);
  }
  async function applyReward(op) {
    if (busy.current) return false;
    busy.current = true;
    try {
      const next = desk
        ? await desk("rewards", db.rev, op)
        : rewardAction(db, op, username || "Demo");
      if (!desk) localStorage.books = JSON.stringify(next);
      D(next);
      flash("Rewards updated");
      return true;
    } catch (e) {
      flash(e);
      return false;
    } finally {
      busy.current = false;
    }
  }
  async function applyShift(op) {
    if (busy.current) return false;
    busy.current = true;
    try {
      const next = desk
        ? await desk("shift", db.rev, op)
        : shiftAction(db, op, username || "Demo", role);
      if (!desk) localStorage.books = JSON.stringify(next);
      D(next);
      flash("Drawer updated");
      return true;
    } catch (e) {
      flash(e);
      return false;
    } finally {
      busy.current = false;
    }
  }
  async function applyFinance(op) {
    if (!owner || busy.current) return false;
    busy.current = true;
    try {
      const next = desk
        ? await desk("finance", db.rev, op)
        : (op.type === "bank" ? bankAction : financeAction)(
            db,
            op,
            username || "Demo",
          ).data;
      if (!desk) localStorage.books = JSON.stringify(next);
      D(next);
      flash("Accounting record saved");
      return true;
    } catch (e) {
      flash(e);
      return false;
    } finally {
      busy.current = false;
    }
  }
  async function save(
    next,
    action,
    after = () => B(""),
    payload: any = undefined,
  ) {
    if (busy.current) return;
    busy.current = true;
    try {
      next = { ...next, rev: db.rev + 1 };
      if (desk) await desk("save", next, action, payload);
      else localStorage.books = JSON.stringify(next);
      D(next);
      after();
      flash("Saved · " + action);
    } catch (e) {
      flash(e);
    } finally {
      busy.current = false;
    }
  }
  const s = db?.settings || {},
    items = db?.items || [],
    docs = db?.docs || [],
    parties = db?.parties || [],
    owner = role === "Owner";
  const due = React.useMemo(() => balances(docs), [docs]);
  const outstanding = (d) => due.get(d.id) ?? d.total - d.paid;
  const visiblePage = (p) =>
    (!["Banking", "Migration"].includes(p) || owner) &&
    !(
      (p === "Manufacturing" && s.manufacturing === false) ||
      (p === "Restaurant" && s.restaurant === false) ||
      (role === "Cashier" &&
        [
          "Manufacturing",
          "Expenses",
          "Purchases",
          "Procurement",
          "Fulfilment",
          "Payments",
          "Warehouses",
          "Rewards",
          "Accounts",
          "GST",
        ].includes(p))
    );
  const allowedKind = (k) =>
    !(
      (k === "Production" && s.manufacturing === false) ||
      (k === "KOT" && s.restaurant === false) ||
      (role === "Cashier" && !["Sale", "Quotation", "KOT"].includes(k))
    );
  const focus = (id) => {
    const initial = document.activeElement;
    requestAnimationFrame(() => {
      if (
        document.activeElement !== initial &&
        document.activeElement !== document.body
      )
        return;
      $(id)?.focus();
      ($(id) as any)?.select?.();
    });
  };
  function modal(name, obj: any = {}) {
    V(obj);
    B(name);
  }
  const [dueOnly, showDue] = state(false);
  function go(p, reminders = false, keepRange = false) {
    showDue(reminders === true);
    if (!visiblePage(p)) return flash("Module unavailable");
    more(100);
    L((prev) => (prev.at(-1) === page ? prev : [...prev.slice(-49), page]));
    P(p);
    B("");
    Q("");
    A("All");
    S(0);
    if (!keepRange && p !== page) F({ from: "", to: "" });
    if (p === pos) focus("#search");
    if (p === "Settings")
      G({
        ...s,
        manufacturing: s.manufacturing !== false,
        restaurant: s.restaurant !== false,
      });
  }
  function start(k = "Sale", t = "") {
    if (!allowedKind(k)) return flash("Document unavailable");
    if (
      (x.lines.length || x.amount) &&
      !confirm("Replace current draft? Hold it first to keep it.")
    )
      return;
    X({ ...blank(k), table: t });
    go(pos);
  }
  function editItem(
    i: any = {
      id: uid(),
      name: "",
      price: 0,
      stock: 0,
      cost: 0,
      rate: 18,
      category: "General",
      unit: "pcs",
      bom: [],
    },
  ) {
    if (role === "Cashier")
      return flash("Managers and owners can edit inventory");
    modal("Item", {
      ...i,
      sell: i.price / 100,
      buy: i.cost / 100,
      bom: i.bom || [],
    });
  }
  function editParty(i: any = { id: uid(), type: "Customer" }) {
    if (role === "Cashier")
      return flash("Managers and owners can edit parties");
    modal("Party", i);
  }
  function nicControls(sale?) {
    if (!desk || demo || !owner) return null;
    return {
      sale,
      rev: db.rev,
      done: (r) => {
        D(r.data);
        if (sale) {
          X(blank());
          Q("");
          S(0);
          B("");
          focus("#search");
        }
        flash(
          r.warning ||
            "NIC issued · " + [r.irn, r.eway].filter(Boolean).join(" · "),
        );
      },
    };
  }
  function preview(d) {
    modal("Print preview", {
      ...d,
      nicResult: db.finance?.portal?.[d.id],
      ...(d.kind === "Purchase order"
        ? {
            approvalStatus: orderStatus(db, d).status,
          }
        : {}),
      design: printOptions(s, d.kind),
    });
  }
  function designDefaults() {
    const brand = v.sample
      ? Object.fromEntries(
          [
            "logo",
            "signature",
            "terms",
            "bank",
            "upi",
            "tagline",
            "printContact",
          ].map((k) => [k, v.settings[k]]),
        )
      : {};
    const updated = applyLayouts(
      { ...s, ...brand },
      v.layoutDraft,
      v.kind,
      v.design,
    );
    save({ ...db, settings: updated }, "Settings", () => {
      G({ ...prefs, ...brand, printProfiles: updated.printProfiles });
      if (v.sample) B("");
      else {
        V({ ...v, layoutDraft: {} });
        flash("Print defaults saved");
      }
    });
  }
  function commit(print = false) {
    run(async () => {
      guardTable(db, x);
      if (x.kind === "Sale" && x.sent?.length && kitchenChanges(x).length)
        throw Error("Send the kitchen changes before checkout");
      const finish = (next) => {
        if (x.kind === "Sale" && showBill) receipt(next.docs[0]);
        X(blank());
        Q("");
        S(0);
        B("");
        if (print) preview(next.docs[0]);
        else focus("#search");
      };
      if (desk && x.kind === "Sale") {
        if (busy.current) return;
        busy.current = true;
        try {
          const next = applySales(db, [await desk("checkout", db.rev, x)]);
          D(next);
          finish(next);
          flash("Saved · Sale");
        } finally {
          busy.current = false;
        }
      } else {
        const next = post(db, x);
        await save(next, x.kind, () => finish(next));
      }
    });
  }
  function transact(type, options: any = {}, order = x) {
    if (busy.current) return;
    if (
      ["stage", "move"].includes(type) &&
      order.id === x.id &&
      JSON.stringify(order) !== JSON.stringify(x)
    )
      return flash("Hold your changes with F6 before updating this table.");
    busy.current = true;
    run(async () => {
      try {
        const op = { ...options, type, order, now: Date.now(), id: uid() };
        const next = desk
          ? await desk("order", db.rev, op)
          : { ...orderAction(db, op), rev: db.rev + 1 };
        if (!desk) localStorage.books = JSON.stringify(next);
        D(next);
        B("");
        if (order.id === x.id) {
          X(blank());
          Q("");
          S(0);
        }
        if (next.docs.length > db.docs.length) preview(next.docs[0]);
        else flash("Order updated");
      } finally {
        busy.current = false;
      }
    });
  }
  function kitchen() {
    if (x.kind === "Sale" && allowedKind("KOT")) transact("ticket");
  }
  function split() {
    if (!x.lines.length) return flash("Add items before splitting");
    if (x.kind === "Sale") modal("Split bill", { counts: {}, method: "Cash" });
  }
  function recall(h) {
    if (
      (x.lines.length || x.amount) &&
      !confirm("Replace current draft? Hold it first to keep it.")
    )
      return;
    X(h);
    go(pos);
  }
  const orders = (db?.held || []).filter((h) => h.kind === "Sale" && h.table);
  const tables = Array.from(
    { length: Math.min(100, Math.max(1, Math.floor(+s.tables || 10))) },
    (_, i) => "Table " + (i + 1),
  );
  function restaurant() {
    const seats = orders.filter((o) => tables.includes(o.table));
    function tile(h) {
      return (
        <div className="ticket" key={h.id}>
          <button className="seat product" onClick={() => recall(h)}>
            <span className="row">
              <b>{h.table}</b>
              <em className={h.stage === "Ready" ? "" : "due"}>
                {h.stage || "Held"}
              </em>
            </span>
            <strong>{M(heldTotal(h))}</strong>
            <small>
              {h.guests ? h.guests + " guests · " : ""}
              {h.lines.length} lines ·{" "}
              {h.opened
                ? new Date(h.opened).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : h.date}
            </small>
            <small>{h.lastTicket || h.note || "Open order"}</small>
          </button>
          <div className="row">
            {h.stage !== "Served" && (
              <button
                onClick={() =>
                  transact(
                    "stage",
                    { stage: h.stage === "Ready" ? "Served" : "Ready" },
                    h,
                  )
                }
              >
                {h.stage === "Ready" ? "Mark served" : "Mark ready"}
              </button>
            )}
            <button
              title="Move table"
              aria-label="Move table"
              onClick={() => modal("Move table", { order: h })}
            >
              <I.ArrowRightLeft /> Move
            </button>
          </div>
        </div>
      );
    }
    return (
      <article>
        <div className="row">
          <h3>Dining room</h3>
          <b>
            {tables.length - new Set(seats.map((h) => h.table)).size} available
            · {orders.length} open · {M(sum(orders, heldTotal))}
          </b>
        </div>
        <div className="tabs">
          {["Takeaway", "Delivery"].map((t) => (
            <button key={t} onClick={() => start("Sale", t)}>
              <I.Plus />
              {t}
            </button>
          ))}
        </div>
        <div className="floor">
          {tables.map((t) => {
            const at = seats.filter((h) => h.table === t);
            return at.length ? (
              at.map(tile)
            ) : (
              <button
                key={t}
                className="free product"
                onClick={() => start("Sale", t)}
              >
                <I.Utensils />
                <b>{t}</b>
                <small>Available</small>
              </button>
            );
          })}
        </div>
        {orders.some((h) => !tables.includes(h.table)) && (
          <>
            <h3>Other open orders</h3>
            <div className="floor">
              {orders.filter((h) => !tables.includes(h.table)).map(tile)}
            </div>
          </>
        )}
      </article>
    );
  }
  function heldTotal(h) {
    try {
      return quote(db, production(h, items)).total;
    } catch {
      return 0;
    }
  }
  function hold() {
    try {
      guardTable(db, x);
      quote(db, production(x, items));
    } catch (e) {
      return flash(e);
    }
    if (!x.lines.length && !x.amount) return flash("Add items first");
    save(
      {
        ...db,
        held: [
          { ...x, opened: x.opened || Date.now() },
          ...db.held.filter((h) => h.id !== x.id),
        ],
      },
      "Hold",
      () => {
        X(blank());
        B("");
        focus("#search");
      },
    );
  }
  function add(i, quantity = 1) {
    if (x.kind === "Production" && !i.bom?.length)
      return flash("Choose a product with a bill of materials");
    if (cash.includes(x.kind)) return flash("Enter an amount on the right");
    let lines = x.lines.slice(),
      j = lines.findIndex((l) => l.id === i.id);
    if (j >= 0) lines[j] = { ...lines[j], qty: +lines[j].qty + quantity };
    else {
      j = lines.length;
      let { img, locations, lots, ...rest } = i;
      if (i.tracking) {
        rest.batch = "";
        rest.expiry = "";
      }
      lines.push({
        ...rest,
        qty: quantity,
        price: [
          "Purchase",
          "Purchase return",
          "Purchase order",
          "Production",
        ].includes(x.kind)
          ? i.cost
          : i.price,
      });
    }
    X(reprice(db, { ...x, lines }));
    S(j);
    Q("");
    focus("#search");
  }
  function line(j, values) {
    let lines = x.lines.slice();
    if (values) lines[j] = { ...lines[j], ...values };
    else lines.splice(j, 1);
    X(reprice(db, { ...x, lines }));
    S(Math.min(j, Math.max(0, lines.length - 1)));
  }
  let calc: any = { total: 0, tax: 0, subtotal: 0 };
  try {
    if (db) calc = quote(db, production(x, items));
  } catch (e) {
    calc.error = e.message;
  }
  const payTotal = calc.total - (calc.reward?.gift || 0);
  const lastValidBill = React.useRef<any>(null);
  function customerBill() {
    const empty = { name: s.name, lines: [], total: 0 };
    if (page !== pos || x.kind !== "Sale") return empty;
    if (calc.error) return lastValidBill.current || empty;
    const saved = !x.lines.length && lastSale;
    if (!saved && !x.lines.length) {
      lastValidBill.current = null;
      return empty;
    }
    const bill = saved || calc;
    const payload = {
      name: s.name,
      saved: saved?.no || "",
      total: bill.total,
      gift: bill.reward?.gift || 0,
      tax: bill.tax,
      discount: paise(saved ? saved.discount : (calc.discount ?? x.discount)),
      paid: saved
        ? saved.paid + saved.change
        : x.method === "Credit"
          ? calc.reward?.gift || 0
          : x.paid === ""
            ? calc.reward?.gift || null
            : paise(x.paid) + (calc.reward?.gift || 0),
      lines: bill.lines.map((l) => ({
        name: l.name,
        qty: l.qty,
        total: l.net + l.tax,
      })),
    };
    lastValidBill.current = payload;
    return payload;
  }
  async function toggleDisplay() {
    try {
      display(await desk("display", showBill ? "off" : "on", customerBill()));
    } catch (e) {
      flash(e);
    }
  }
  effect(() => {
    if (!lastSale) return;
    if (x.lines.length || page !== pos) {
      receipt(null);
      return;
    }
    const t = setTimeout(() => receipt(null), 6000);
    return () => clearTimeout(t);
  }, [lastSale, x, page]);
  effect(() => {
    if (showBill && desk && db)
      desk("display", "update", customerBill())
        .then((ok) => {
          if (!ok) display(false);
        })
        .catch(() => display(false));
  }, [showBill, db, x, page, lastSale]);
  function payVia(method) {
    if (page !== pos || x.kind !== "Sale" || !x.lines.length) return;
    X({
      ...x,
      method,
      paid: "",
      second: 0,
      secondary: method === "UPI" ? "Cash" : "UPI",
    });
    modal("Payment");
  }
  const low = (i) => !i.service && i.stock <= (i.reorder ?? 5);
  const expiryDay = date(new Date(Date.now() + 30 * 86400000));
  const expires = (i) =>
    i.tracking
      ? i.lots?.some((l) => l.qty > 0 && l.expiry && l.expiry <= expiryDay)
      : !i.service && i.expiry && i.expiry <= expiryDay;
  const catalog = page === pos || page === "Inventory";
  const searchIndex = React.useMemo(
    () => (catalog ? items.map(searchText) : []),
    [items, catalog],
  );
  const categories = React.useMemo(
    () =>
      catalog
        ? [...new Set<string>(items.map((i) => i.category).filter(Boolean))]
        : [],
    [items, catalog],
  );
  const counts = React.useMemo(
    () =>
      page === "Inventory"
        ? [items.filter(low).length, items.filter(expires).length]
        : [],
    [items, page, expiryDay],
  );
  const products = React.useMemo(() => {
    if (!catalog) return [];
    const needle = q.trim().toLowerCase();
    if (!needle && category === "All") return items;
    return items.filter(
      (i, j) =>
        (!needle || searchIndex[j].includes(needle)) &&
        (category === "All" ||
          (category === "Low stock"
            ? low(i)
            : category === "Expiry alerts"
              ? expires(i)
              : category === "★"
                ? i.fav
                : i.category === category)),
    );
  }, [catalog, items, category, q, searchIndex, expiryDay]);
  const partyBalances = React.useMemo(() => {
    const totals = new Map();
    if (page === "Overview" || page === "Parties")
      for (const d of docs)
        if (d.party) totals.set(d.party, (totals.get(d.party) || 0) + delta(d));
    return totals;
  }, [docs, page]);
  const matchingParties = React.useMemo(
    () => (page === "Parties" ? filter(parties, q) : []),
    [parties, q, page],
  );
  const commands =
    popup === "Search"
      ? [
          ...pages
            .filter(visiblePage)
            .map((name) => ({ name, fn: () => go(name) })),
          ...types
            .filter(allowedKind)
            .map((k) => ({ name: "New " + k, fn: () => start(k) })),
          { name: "Print last bill", fn: () => docs[0] && preview(docs[0]) },
          ...items.map((i) => ({
            ...i,
            fn: () => {
              go(pos);
              add(i);
            },
          })),
          ...parties.map((i) => ({ ...i, fn: () => editParty(i) })),
          ...docs.map((i) => ({
            name: i.no + " " + (i.person?.name || ""),
            fn: () => preview(i),
          })),
        ]
      : [];
  const keys: any = {
    "Ctrl+m": ["Payment reminders", () => go("Fulfilment", true)],
    "Ctrl+g": ["Cash drawer", () => go("Drawer")],
    "Ctrl+1": ["Pay by cash", () => payVia("Cash")],
    "Ctrl+2": ["Pay by UPI", () => payVia("UPI")],
    "Ctrl+3": ["Pay by card", () => payVia("Card")],
    "Ctrl+i": ["About Omega Books", () => B("About Omega Books")],
    F1: ["Keyboard shortcuts", () => modal("Keyboard")],
    F2: ["New sale", () => start()],
    F3: [
      "Customer",
      () => {
        go(pos);
        focus("#party");
      },
    ],
    F4: [
      "Find product",
      () => {
        go(pos);
        focus("#search");
      },
    ],
    F5: ["Quantity", () => focus("#qty" + selected)],
    "Ctrl+j": ["Kitchen changes", kitchen],
    "Ctrl+l": ["Split bill", split],
    F6: ["Hold", hold],
    F7: ["Recall", () => modal("Held bills")],
    F8: [
      "Payment",
      () => {
        if (
          [
            "Production",
            "Adjustment",
            "Sales order",
            "Purchase order",
            "Quotation",
            "Proforma",
            "Delivery challan",
            "KOT",
          ].includes(x.kind) ||
          (!x.lines.length && !x.amount) ||
          calc.error
        )
          return;
        modal("Payment");
      },
    ],
    F9: ["Save & print", () => commit(true)],
    F10: ["Discount", () => focus("#discount")],
    F11: [
      "Full screen",
      () =>
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        )?.catch?.(() => {}),
    ],
    F12: ["Print settings", () => go("Settings")],
    "Ctrl+k": ["Search", () => modal("Search", { query: "" })],
    "Ctrl+b": ["Sidebar", () => document.body.classList.toggle("mini")],
    "Ctrl+,": ["Settings", () => go("Settings")],
    "Ctrl+f": [
      "Find",
      () => ($("#search") ? focus("#search") : modal("Search", { query: "" })),
    ],
    "Ctrl+n": ["New", () => create()],
    "Ctrl+s": [
      "Save",
      () =>
        popup === "Print preview"
          ? owner && designDefaults()
          : popup
            ? $("dialog #submit")?.click()
            : page === pos
              ? hold()
              : $("main #submit, form #submit")?.click(),
    ],
    "Ctrl+p": [
      "Print",
      () =>
        popup === "Print preview" ? printing() : docs[0] && preview(docs[0]),
    ],
    "Ctrl+d": [
      "Duplicate",
      () => {
        let d = popup === "Print preview" ? v : docs[0];
        if (d && !d.sample && types.includes(d.kind) && allowedKind(d.kind)) {
          if (
            (x.lines.length || x.amount) &&
            !confirm("Replace current draft with duplicate?")
          )
            return;
          X({
            ...blank(d.kind),
            party: d.party,
            site: d.site,
            lines: d.lines,
            discount: d.manualDiscount ?? d.discount,
            note: d.note,
            place: d.place,
            inter: d.inter,
            amount: d.amount,
          });
          go(pos);
        }
      },
    ],
    "Ctrl+Enter": ["Finalize", () => commit()],
  };
  effect(() => {
    function key(e) {
      if (!db || locked) return;
      if (e.altKey && e.key === "ArrowLeft") {
        const p = history.at(-1);
        if (p) {
          go(p);
          L(history.slice(0, -1));
        }
        return;
      }
      if (e.altKey || (e.shiftKey && e.key.length > 1 && e.key !== "Enter"))
        return;
      let k =
        (e.ctrlKey || e.metaKey ? "Ctrl+" : "") +
        (e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (e.shiftKey && (e.ctrlKey || e.metaKey)) return;
      if (e.target.dataset.capture) {
        if (k === "Escape") {
          e.preventDefault();
          e.target.blur();
          return;
        }
        e.preventDefault();
        if (!e.repeat && /^(F([1-9]|1[0-2])|Ctrl\+[a-z123])$/.test(k)) {
          const target = e.target.dataset.capture,
            old = bindings[target] || target,
            other = Object.keys(keys).find((a) => (bindings[a] || a) === k),
            next = { ...bindings, [target]: k };
          if (other) next[other] = old;
          Y(next);
          localStorage.shortcuts = JSON.stringify(next);
        }
        return;
      }
      const matched = Object.keys(keys).find((a) => (bindings[a] || a) === k);
      if (matched) k = matched;
      else if (keys[k]) return;
      if (k === "Escape") {
        if (popup) B("");
        else if (q) Q("");
        return;
      }
      if (["ArrowUp", "ArrowDown"].includes(k)) {
        if (popup === "Search") {
          const a = Array.from(
            document.querySelectorAll<HTMLElement>("dialog .result"),
          );
          if (a.length) {
            const idx = a.indexOf(e.target);
            if (e.target.tagName === "INPUT" && k === "ArrowDown") {
              e.preventDefault();
              a[0].focus();
              return;
            }
            if (idx >= 0) {
              e.preventDefault();
              if (k === "ArrowUp" && idx === 0)
                document.querySelector<HTMLInputElement>("dialog input")?.focus();
              else
                a[(idx + (k === "ArrowUp" ? -1 : 1) + a.length) % a.length].focus();
              return;
            }
          }
        } else if (!["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) {
          let a = Array.from(
            document.querySelectorAll<HTMLElement>(
              popup ? "dialog .result" : "main .product, main tr[tabindex]",
            ),
          );
          if (a.length) {
            e.preventDefault();
            let i = a.indexOf(e.target);
            a[(i + (k === "ArrowUp" ? -1 : 1) + a.length) % a.length].focus();
            return;
          }
        }
      }
      if (
        popup &&
        !(
          popup === "Payment" &&
          ["F9", "Ctrl+1", "Ctrl+2", "Ctrl+3", "Ctrl+Enter"].includes(k)
        ) &&
        !(popup === "Print preview" && ["Ctrl+p", "Ctrl+d"].includes(k)) &&
        k !== "Ctrl+s"
      )
        return;
      if (keys[k]) {
        e.preventDefault();
        if (
          [
            "Ctrl+j",
            "Ctrl+l",
            "F5",
            "F6",
            "F8",
            "F9",
            "F10",
            "Ctrl+Enter",
          ].includes(k) &&
          page !== pos
        )
          return;
        if (!e.repeat) keys[k][1]();
        return;
      }
      if (
        k === "Enter" &&
        e.target.tagName === "INPUT" &&
        e.target.id !== "search" &&
        !popup &&
        !e.target.form
      ) {
        e.preventDefault();
        let inputs = Array.from(
          document.querySelectorAll<HTMLElement>(
            "main input:not(:disabled):not([hidden]):not([type=hidden]),main select:not(:disabled)",
          ),
        );
        inputs[inputs.indexOf(e.target) + 1]?.focus();
      }
      if (
        page === pos &&
        !popup &&
        !["SELECT", "INPUT", "TEXTAREA"].includes(e.target.tagName) &&
        x.lines[selected]
      ) {
        if (k === "Delete") line(selected, null);
        if (["+", "-"].includes(k))
          line(selected, {
            qty: Math.max(1, +x.lines[selected].qty + (k === "+" ? 1 : -1)),
          });
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  effect(() => {
    if (popup) {
      let d = document.querySelector("dialog");
      if (d && !d.open) d.showModal();
      if (popup === "Print preview") $("dialog select")?.focus();
      else if (popup === "Keyboard") $("dialog button")?.focus();
      else $("dialog input:not([type=checkbox]),dialog .result")?.focus();
    }
  }, [popup]);
  const map: any = {
    Procurement: ["Purchase order"],
    Purchases: ["Purchase", "Purchase order", "Purchase return"],
    Fulfilment: ["Sales order"],
    Sales: [
      "Sale",
      "Sales order",
      "Quotation",
      "Proforma",
      "Delivery challan",
      "Sales return",
    ],
    Expenses: ["Expense"],
    Payments: ["Receipt", "Supplier payment", "Advance applied"],
    Manufacturing: ["Production"],
    Restaurant: ["KOT"],
  };
  function create() {
    if (page === "Manufacturing") return $("#planJob")?.click();
    if (page === "Accounts" && owner) return $("#newJournal")?.click();
    if (page === "Restaurant") start("Sale", "Takeaway");
    else if (page === "Inventory") editItem();
    else if (page === "Parties") editParty();
    else start(map[page]?.[0] || "Sale");
  }
  async function printing(pdf = false) {
    await run(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(
          document.querySelectorAll<HTMLImageElement>(".invoice img"),
        ).map((i) => i.decode()),
      );
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const p = v.design,
        { thermal, width, height } = dimensions(p);
      const printer =
        p.device === "?"
          ? ""
          : p.device ||
            (v.kind === "KOT" ? s.kitchen : thermal ? s.thermal : s.printer);
      if (desk) {
        if (!pdf && printer && !printers.includes(printer))
          throw Error(
            "Printer unavailable. Select Ask each time in Printer & copies.",
          );
        const length = thermal
          ? Math.min(
              3000,
              Math.ceil(($(".invoice").scrollHeight * 25.4) / 96 + 3),
            )
          : height;
        await desk(pdf ? "pdf" : "print", printer || "", {
          width,
          height: length,
          copies: +p.copies,
          name: v.no,
        });
      } else window.print();
    });
  }
  function table(a) {
    let purchases, dispatches;

    return (
      <Table
        heads={["Document", "Party", "Date", "Status", "Amount"]}
        rows={a.map((d) => [
          <>
            <b>{d.no}</b>
            <small>{d.kind}</small>
          </>,
          d.person?.name || d.operator || "Walk-in",
          time(d.date),
          <em
            className={
              ["Sale", "Purchase"].includes(d.kind) && outstanding(d) > 0
                ? "due"
                : ""
            }
          >
            {d.kind === "Sales order"
              ? salesProgress(db, d, (dispatches ??= fulfilmentIndex(db)))
                  .status
              : d.kind === "Advance applied"
                ? "Applied"
                : d.jobId
                  ? "Posted"
                  : d.kind === "Purchase order"
                    ? orderStatus(db, d, (purchases ??= procurementIndex(db)))
                        .status
                    : d.kind === "Goods receipt"
                      ? "Received"
                      : [
                            "Quotation",
                            "Delivery challan",
                            "KOT",
                            "Proforma",
                            "Purchase order",
                            "Production",
                            "Adjustment",
                          ].includes(d.kind)
                        ? "Issued"
                        : outstanding(d) > 0
                          ? outstanding(d) < d.total
                            ? "Partial"
                            : "Unpaid"
                          : "Paid"}
          </em>,
          <b>{M(d.total)}</b>,
        ])}
        click={(i) => preview(a[i])}
      />
    );
  }
  const today = date();
  function overview() {
    const sales = docs.filter((d) => d.kind === "Sale"),
      now = sales.filter((d) => d.date === today);
    const reminders =
      role === "Cashier" ? [] : collections(db).filter((r) => r.followUpDue);
    const totals = new Map(),
      dailySales = new Map();
    for (const d of sales) {
      dailySales.set(d.date, (dailySales.get(d.date) || 0) + d.total);
      for (const l of d.lines) {
        const t = totals.get(l.id) || { count: 0, revenue: 0 };
        t.count += l.qty;
        t.revenue += l.net + l.tax;
        totals.set(l.id, t);
      }
    }
    const top = items
      .filter((i) => totals.has(i.id))
      .map((i) => ({ ...i, ...totals.get(i.id) }))
      .filter((i) => i.count)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    let days = Array.from({ length: period }, (_, i) => {
      let dt = new Date();
      dt.setDate(dt.getDate() + 1 - period + i);
      let day = date(dt);
      return {
        day,
        val: dailySales.get(day) || 0,
      };
    });
    let max = Math.max(
        10000,
        Math.ceil(Math.max(...days.map((d) => d.val)) / 400000) * 400000,
      ),
      step = 680 / (period - 1),
      points = days.map(({ val }, i) => [i * step, 164 - (val / max) * 156]),
      path = points
        .map(([x, y], i) =>
          i
            ? "C" +
              (x - step / 2) +
              " " +
              points[i - 1][1] +
              " " +
              (x - step / 2) +
              " " +
              y +
              " " +
              x +
              " " +
              y
            : "M0 " + y,
        )
        .join(" ");
    return (
      <>
        {!!reminders.length && (
          <button className="dueNotice" onClick={() => go("Fulfilment", true)}>
            <I.Bell />
            Payment follow-ups due · {reminders.length} ·{" "}
            {M(sum(reminders, (r) => r.amount))}
            <I.ArrowRight />
          </button>
        )}
        <div className="stats">
          {[
            [
              "Today's sales",
              sum(now, (d) => d.total),
              I.TrendingUp,
              "#007aff",
              now.length + " invoices",
            ],
            [
              "Money in",
              sum(
                docs.filter(
                  (d) =>
                    d.date === today && ["Receipt", "Sale"].includes(d.kind),
                ),
                (d) => d.paid,
              ),
              I.ArrowDownLeft,
              "#00986d",
              "Received today",
            ],
            [
              "Receivables",
              sum(parties, (p) => Math.max(0, partyBalances.get(p.id) || 0)),
              I.Clock3,
              "#e58a09",
              "All outstanding",
            ],
            [
              "Stock value",
              sum(
                items.filter((i) => !i.service),
                (i) => Math.round(i.stock * i.cost),
              ),
              I.Boxes,
              "#8750df",
              items.filter(low).length + " low stock",
            ],
          ].map(([title, n, Icon, color, hint]: any, i) => (
            <button
              key={i}
              disabled={role === "Cashier" && i === 1}
              onClick={() =>
                go(["Sales", "Payments", "Parties", "Inventory"][i])
              }
            >
              <div className="row">
                <span
                  className="badge"
                  style={{ color, background: color + "15" }}
                >
                  <Icon size={19} />
                </span>
                {title}
              </div>
              <strong>{M(n)}</strong>
              <small>{hint}</small>
            </button>
          ))}
        </div>
        <div className="dash">
          <div>
            <article>
              <div className="row">
                <h3>Sales overview</h3>
                <select
                  aria-label="Sales overview period"
                  value={period}
                  onChange={(e) => U(+e.target.value)}
                >
                  {[7, 14, 30].map((i) => (
                    <option key={i} value={i}>
                      Last {i} days
                    </option>
                  ))}
                </select>
              </div>
              <strong>{M(sum(days, (d) => d.val))}</strong>
              <div className="graph">
                <div>
                  {[4, 3, 2, 1, 0].map((n) => {
                    const rupees = (max * n) / 400;
                    return (
                      <small key={n}>
                        {rupees >= 100000
                          ? "₹" + (rupees / 100000).toFixed(1) + "L"
                          : rupees >= 1000
                            ? "₹" + (rupees / 1000).toFixed(rupees >= 10000 ? 0 : 1) + "k"
                            : M((max * n) / 4)}
                      </small>
                    );
                  })}
                </div>
                <svg viewBox="0 0 680 173" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="a" x1="0" x2="0" y1="0" y2="1">
                      <stop stopColor="#007aff" stopOpacity=".26" />
                      <stop
                        offset="100%"
                        stopColor="#007aff"
                        stopOpacity=".01"
                      />
                    </linearGradient>
                  </defs>
                  {[8, 47, 86, 125, 164].map((y) => (
                    <path
                      key={y}
                      d={"M0 " + y + "H680"}
                      stroke="var(--border)"
                      strokeDasharray="5 5"
                    />
                  ))}
                  <path d={path + " V164 H0 Z"} fill="url(#a)" />
                  <path
                    d={path}
                    stroke="#087aff"
                    strokeWidth="3.5"
                    fill="none"
                  />
                  {points.map(([x, y], i) => (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r={period === 7 ? 4 : 2}
                      fill="white"
                      stroke="#087aff"
                      strokeWidth="2.5"
                    >
                      <title>
                        {time(days[i].day)} · {M(days[i].val)}
                      </title>
                    </circle>
                  ))}
                </svg>
                <footer>
                  {days
                    .filter(
                      (_, i) =>
                        i === days.length - 1 ||
                        (i % Math.ceil(period / 6) === 0 &&
                          days.length - 1 - i >= Math.ceil(period / 10)),
                    )
                    .map((d) => (
                      <small key={d.day}>{time(d.day)}</small>
                    ))}
                </footer>
              </div>
            </article>
            <article>
              <div className="row">
                <h3>Recent transactions</h3>
                <button className="link" onClick={() => go("Reports")}>
                  View all <I.ArrowRight />
                </button>
              </div>
              {table(docs.slice(0, 6))}
            </article>
          </div>
          <div>
            <article>
              <h3>Quick actions</h3>
              <div className="quick">
                {[
                  ["New sale", I.ReceiptText, () => start(), true],
                  [
                    "Purchase",
                    I.ShoppingBag,
                    () => start("Purchase"),
                    role !== "Cashier",
                  ],
                  [
                    "Add item",
                    I.PackagePlus,
                    () => editItem(),
                    role !== "Cashier",
                  ],
                  [
                    "Receive",
                    I.Wallet,
                    () => start("Receipt"),
                    role !== "Cashier",
                  ],
                ]
                  .filter(([, , , ok]) => ok)
                  .map(([t, Icon, fn]: any) => (
                    <button key={t} onClick={fn}>
                      <Icon />
                      {t}
                    </button>
                  ))}
              </div>
            </article>
            <article>
              <div className="row">
                <h3>Top products</h3>
                <button className="link" onClick={() => go("Inventory")}>
                  View all
                </button>
              </div>
              {top.map((i) => (
                <button
                  className="top"
                  key={i.id}
                  onClick={() => {
                    go(pos);
                    add(i);
                  }}
                >
                  <Thumb i={i} />
                  <span>
                    {i.name}
                    <small>{i.count} sold</small>
                  </span>
                  <b>{M(i.revenue)}</b>
                </button>
              ))}
              {!top.length && <p>No sales yet</p>}
            </article>
          </div>
        </div>
      </>
    );
  }
  const search = (
    <div className="search">
      <I.Search />
      <input
        id="search"
        placeholder={
          page === pos
            ? "Scan code, 3*code or search"
            : "Search " + page.toLowerCase()
        }
        value={q}
        onChange={(e) => Q(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || page !== pos) return;
          const raw = q.trim();
          if (!raw) return;
          const key = raw.toLowerCase();
          const codeMatches = (i, c) =>
            [i.barcode, i.sku]
              .filter(Boolean)
              .some((v) => String(v).trim().toLowerCase() === c);
          const exact = items.find((i) => codeMatches(i, key));
          if (exact) return add(exact);
          const match = raw.match(/^(\d+(?:\.\d{1,3})?)\*(.+)$/);
          if (match) {
            const qty = +match[1],
              code = match[2].trim().toLowerCase();
            const found = items.find((i) => codeMatches(i, code));
            if (!found || !(qty > 0) || qty > 999999) {
              flash("Check quantity and product code: " + raw, true);
              (e.target as HTMLInputElement).select();
              return;
            }
            return add(found, qty);
          }
          if (products.length === 1) return add(products[0]);
          if (products.length > 1) {
            document.querySelector<HTMLElement>("main .product, main tr[tabindex]")?.focus();
            return;
          }
          flash("Item not found: " + raw, true);
          Q("");
        }}
      />
      <kbd>{page === pos ? "F4" : "Ctrl F"}</kbd>
    </div>
  );
  const columns = [
    "name",
    "sku",
    "barcode",
    "category",
    "price",
    "cost",
    "stock",
    "unit",
    "rate",
    "hsn",
    "warehouse",
    "batch",
    "expiry",
  ];
  async function importItems(file) {
    if (!file) return;
    const result = Papa.parse(await file.text(), {
      header: true,
      skipEmptyLines: "greedy",
    });
    if (
      result.errors.length ||
      !["name", "price", "sku"].every((k) => result.meta.fields.includes(k))
    )
      throw Error("Check CSV. Use exported headers.");
    const ids = new Set(
      items.flatMap((i) => [i.sku, i.barcode]).filter(Boolean),
    );
    const imported = result.data.map((row, j) => {
      const i: any = { id: uid() };
      for (const k of columns) i[k] = String(row[k] || "").trim();
      for (const k of ["price", "cost", "rate", "stock"]) {
        i[k] = Number(i[k]);
        if (!Number.isFinite(i[k]) || i[k] < 0)
          throw Error("Invalid " + k + " at row " + (j + 2));
      }
      if (
        !i.name ||
        !i.sku ||
        ids.has(i.sku) ||
        (i.barcode && ids.has(i.barcode)) ||
        i.rate > 100
      )
        throw Error("Duplicate code or invalid entry at row " + (j + 2));
      ids.add(i.sku);
      if (i.barcode) ids.add(i.barcode);
      return { ...i, price: paise(i.price), cost: paise(i.cost) };
    });
    if (imported.length && confirm("Add " + imported.length + " products?"))
      await save({ ...db, items: [...items, ...imported] }, "Inventory");
  }
  function catalogue() {
    const count = (i) => (page === pos ? available(i, x.site) : i.stock);
    const quote = (i) =>
      page === pos ? (tier(db, x, i, 1)?.price ?? i.price) : i.price;
    return (
      <>
        <div className="row">
          {search}
          {page === "Inventory" && (
            <>
              <button
                onClick={() =>
                  csv(
                    [
                      columns,
                      ...products.map((i) =>
                        columns.map((k) =>
                          ["price", "cost"].includes(k) ? i[k] / 100 : i[k],
                        ),
                      ),
                    ],
                    "Inventory",
                  )
                }
              >
                Export CSV
              </button>
              {role !== "Cashier" && (
                <button onClick={() => $("#import")?.click()}>
                  Import CSV
                </button>
              )}
              <input
                hidden
                id="import"
                type="file"
                accept=".csv"
                onChange={(e) => {
                  const file = e.target.files[0];
                  e.target.value = "";
                  run(() => importItems(file));
                }}
              />
            </>
          )}
          {["Grid", "List", "Table"].map((n, i) => {
            let Icon = [I.LayoutGrid, I.List, I.Table2][i];
            return (
              <button
                key={i}
                title={n}
                aria-label={n + " view"}
                className={view === n ? "active" : ""}
                onClick={() => W(n)}
              >
                <Icon />
              </button>
            );
          })}
        </div>
        <div className="tabs">
          {["All", "★", ...categories].map((n) => (
            <button
              key={n}
              className={category === n ? "active" : ""}
              onClick={() => A(n)}
            >
              {n}
            </button>
          ))}
          {page === "Inventory" && (
            <>
              <button
                className={category === "Low stock" ? "active" : ""}
                onClick={() => A("Low stock")}
              >
                Low stock · {counts[0]}
              </button>
              <button
                className={category === "Expiry alerts" ? "active" : ""}
                onClick={() => A("Expiry alerts")}
              >
                Expired or within 30 days · {counts[1]}
              </button>
              {role !== "Cashier" && (
                <button onClick={() => start("Adjustment")}>
                  Adjust stock
                </button>
              )}
            </>
          )}
        </div>
        {view === "Table" ? (
          <Table
            heads={["SKU", "Product", "Stock", "Price"]}
            rows={products.slice(0, maxList).map((i) => {
              const q = count(i);
              return [
                i.sku,
                i.name,
                i.service ? (
                  "Service"
                ) : q <= 0 ? (
                  <span className="outStock">{q} {i.unit}</span>
                ) : low(i) ? (
                  <span className="lowStock">{q} {i.unit}</span>
                ) : (
                  q + " " + i.unit
                ),
                M(quote(i)),
              ];
            })}
            click={(j) =>
              page === pos ? add(products[j]) : editItem(products[j])
            }
          />
        ) : (
          <div className={view === "List" ? "list" : "grid"}>
            {products.slice(0, maxList).map((i) => {
              const q = count(i);
              return (
                <button
                  className="product"
                  key={i.id}
                  onClick={() => (page === pos ? add(i) : editItem(i))}
                >
                  <Thumb i={i} />
                  <b>
                    {i.fav ? "★ " : ""}
                    {i.name}
                  </b>
                  <small className={!i.service && q <= 0 ? "outStock" : !i.service && low(i) ? "lowStock" : ""}>
                    {i.service
                      ? "Service"
                      : (q <= 0 ? "Out of stock" : q + " " + i.unit)}{" "}
                    · {i.sku}
                  </small>
                  <b className="blue">{M(quote(i))}</b>
                </button>
              );
            })}
          </div>
        )}
        {products.length > maxList && (
          <button onClick={() => more(maxList + 100)}>Show more</button>
        )}
      </>
    );
  }
  const party = [["", "Walk-in"], ...parties.map((i) => [i.id, i.name])];
  function checkout() {
    const making = x.kind === "Production";
    const remittance = ["Receipt", "Supplier payment"].includes(x.kind);
    const eligible = remittance ? payable(docs, due, x) : [];
    const openTotal = sum(eligible, (d) => outstanding(d));
    const applied =
      x.target === "advance" ? 0 : Math.min(paise(x.amount), openTotal);
    return (
      <div className="checkout">
        <div>
          {x.kind === "Sale" && (
            <div className="row counterTools">
              {diningTable(x.table) && (
                <button onClick={() => go("Restaurant")}>
                  <I.ArrowLeft /> Back to Restaurant
                </button>
              )}
              <button onClick={() => go("Drawer")}>
                <I.Wallet />
                {activeShift(db)
                  ? "Shift #" + activeShift(db).no
                  : "Open shift"}{" "}
                · Ctrl G
              </button>
              {desk && (
                <>
                  <button onClick={toggleDisplay}>
                    <I.Monitor />
                    {showBill ? "Hide display" : "Customer display"}
                  </button>
                  {showBill && (
                    <button
                      onClick={() => {
                        receipt(null);
                        lastValidBill.current = null;
                        desk("display", "update", {
                          name: s.name,
                          lines: [],
                          total: 0,
                        }).catch(() => {});
                      }}
                    >
                      Clear display
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {remittance ? (
            <article>
              <h3>
                {x.kind === "Receipt"
                  ? "Open sales invoices"
                  : "Open purchase bills"}
              </h3>
              <p>
                {x.party
                  ? "Select an invoice to fill the amount, or enter a payment to settle the oldest balances first."
                  : "Select a party with F3."}
              </p>
              <Table
                heads={["Invoice", "Date", "Total", "Outstanding"]}
                rows={eligible.map((d) => [
                  d.no,
                  d.date,
                  M(d.total),
                  M(outstanding(d)),
                ])}
                click={(j) =>
                  X({
                    ...x,
                    target: eligible[j].id,
                    amount: outstanding(eligible[j]) / 100,
                  })
                }
              />
              {x.party && (
                <p>
                  Open {M(openTotal)} · Applying {M(applied)} · On account{" "}
                  {M(paise(x.amount) - applied)}
                </p>
              )}
            </article>
          ) : x.kind === "Expense" ? (
            <article>
              <h3>Expense</h3>
              <p>Enter a category, amount and payment details.</p>
              <Form
                v={x}
                set={X}
                fields={[
                  ["expenseCategory", "Category"],
                  ["note", "Description"],
                ]}
              />
            </article>
          ) : (
            catalogue()
          )}
        </div>
        <article>
          <div className="checkoutBody">
          <div className="row">
            <select aria-label="Document type" value={x.kind} onChange={(e) => start(e.target.value)}>
              {types.filter(allowedKind).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <button title="Hold F6" aria-label="Hold bill F6" onClick={hold}>
              <I.Pause /> F6
            </button>
            <button
              title="Held bills F7"
              aria-label={"Held bills (" + db.held.length + ")"}
              onClick={() => modal("Held bills")}
            >
              <I.History /> {db.held.length}
            </button>
          </div>
          <Form
            v={x}
            set={(n) =>
              X({
                ...(n.site !== x.site
                  ? {
                      ...n,
                      lines: n.lines.map((l) =>
                        l.batch || l.serials || l.expiry
                          ? { ...l, batch: "", serials: "", expiry: "" }
                          : l,
                      ),
                    }
                  : n.party !== x.party
                    ? reprice(db, {
                        ...n,
                        points: 0,
                        rewardSource: "",
                        ...(!n.party ? { dueDate: "" } : {}),
                      })
                    : n),
                target:
                  x.target === "advance"
                    ? "advance"
                    : n.party !== x.party || n.date !== x.date
                      ? ""
                      : x.target,
              })
            }
            fields={[
              ["party", "Party · F3", party, { id: "party" }],
              ...(x.kind === "Sales return" && x.party
                ? [
                    [
                      "rewardSource",
                      "Reverse rewards from",
                      [
                        ["", "No points adjustment"],
                        ...docs
                          .filter(
                            (d) =>
                              d.kind === "Sale" &&
                              d.party === x.party &&
                              d.reward,
                          )
                          .map((d) => [d.id, d.no + " · " + M(d.total)]),
                      ],
                    ],
                  ]
                : []),
              ["date", "Date", "date"],
              ...(x.kind === "Sale" && x.party
                ? [["dueDate", "Payment due", "date", { min: x.date }]]
                : x.kind === "Sales order"
                  ? [["promised", "Promised delivery", "date", { min: x.date }]]
                  : []),
              ...(!cash.includes(x.kind) && db.distribution?.sites?.length
                ? [
                    [
                      "site",
                      "Warehouse",
                      warehouses(db).map((w) => [w.id, w.name]),
                    ],
                  ]
                : []),
              ...(!cash.includes(x.kind)
                ? [
                    [
                      "table",
                      "Table / reference",
                      "text",
                      { readOnly: !!x.opened && diningTable(x.table) },
                    ],
                    ...(x.kind === "Sale" && x.table
                      ? [["guests", "Guests", "number", { min: 1, step: 1 }]]
                      : []),
                    ["inter", "Interstate", "checkbox"],
                    ...([
                      "Sale",
                      "Sales return",
                      "Purchase",
                      "Purchase return",
                      "Quotation",
                      "Proforma",
                      "Purchase order",
                      "Delivery challan",
                      "Sales order",
                    ].includes(x.kind)
                      ? [["place", "Place of supply"]]
                      : []),
                    ...(x.kind === "Purchase" || x.kind === "Purchase return"
                      ? [["vendorRef", "Supplier reference"]]
                      : []),
                    ...(x.kind.endsWith("return")
                      ? [["sourceNo", "Original invoice no."]]
                      : []),
                  ]
                : []),
              ["note", "Notes"],
              ...(x.kind === "Production"
                ? [["waste", "Wastage %", "number"]]
                : x.kind === "Adjustment"
                  ? [["reduce", "Reduce stock", "checkbox"]]
                  : []),
            ]}
          />
          {cash.includes(x.kind) ? (
            <Form
              v={x}
              set={(n) => {
                const match = eligible.find((d) => d.id === n.target);
                X(
                  match && x.target !== n.target
                    ? { ...n, amount: outstanding(match) / 100 }
                    : n,
                );
              }}
              fields={[
                ...(remittance
                  ? [
                      [
                        "target",
                        "Apply payment",
                        [
                          ["", "Oldest first"],
                          ["advance", "On account"],
                          ...eligible.map((d) => [
                            d.id,
                            d.no + " · " + M(outstanding(d)),
                          ]),
                        ],
                      ],
                    ]
                  : []),
                ["amount", "Amount ₹", "number"],
              ]}
            />
          ) : (
            <>
              {x.lines.map((l, j) => (
                <div
                  key={l.id + "-" + j}
                  tabIndex={0}
                  onFocus={() => S(j)}
                  className={"line " + (selected === j ? "chosen" : "")}
                >
                  <b>{l.name}</b>
                  <Tags
                    item={items.find((i) => i.id === l.id)}
                    value={l}
                    site={x.site}
                    incoming={
                      ["Purchase", "Production", "Sales return"].includes(
                        x.kind,
                      ) ||
                      (x.kind === "Adjustment" && !x.reduce)
                    }
                    onChange={(patch) => line(j, patch)}
                  />
                  {l.tracking === "Batch" && !making && !x.table && (
                    <button
                      onClick={() =>
                        X({
                          ...x,
                          lines: [
                            ...x.lines,
                            { ...l, qty: 1, batch: "", expiry: "" },
                          ],
                        })
                      }
                    >
                      + Another batch
                    </button>
                  )}
                  {l.priceTier && <small className="blue">{l.priceTier}</small>}
                  {x.kind === "Sale" && x.table && allowedKind("KOT") && (
                    <input
                      className="instruction"
                      placeholder="Kitchen instructions"
                      aria-label={"Instructions for " + l.name}
                      value={l.instruction || ""}
                      onChange={(e) => line(j, { instruction: e.target.value })}
                    />
                  )}
                  {making &&
                    calc.lines?.[j]?.inputs.map((part, n) => (
                      <small key={n}>
                        <Tags
                          item={items.find((i) => i.id === part.id)}
                          site={x.site}
                          value={l.components?.[part.id] || {}}
                          onChange={(patch) =>
                            line(j, {
                              components: {
                                ...l.components,
                                [part.id]: {
                                  ...l.components?.[part.id],
                                  ...patch,
                                },
                              },
                            })
                          }
                        />
                        {part.name} · {part.used} {part.unit} · {M(part.cost)}
                      </small>
                    ))}
                  <div className="row">
                    <input
                      aria-label="Quantity"
                      id={"qty" + j}
                      type="number"
                      value={l.qty}
                      onChange={(e) => line(j, { qty: +e.target.value })}
                    />
                    ×
                    <input
                      aria-label="Price"
                      type="number"
                      disabled={making}
                      value={
                        (making ? (calc.lines?.[j]?.price ?? 0) : l.price) / 100
                      }
                      onChange={(e) =>
                        line(j, {
                          price: paise(e.target.value),
                          manualPrice: true,
                          priceTier: "",
                        })
                      }
                    />
                    <b>
                      {M(
                        making
                          ? (calc.lines?.[j]?.materialCost ?? 0)
                          : Math.round(l.price * l.qty),
                      )}
                    </b>
                    <button
                      title="Remove"
                      aria-label={"Remove " + l.name}
                      onClick={() => line(j, null)}
                    >
                      <I.X />
                    </button>
                  </div>
                  {(() => {
                    const src = items.find((i) => i.id === l.id);
                    const outKinds = ["Sale", "Delivery challan", "Purchase return", "Sales order"];
                    if (src && !src.service && outKinds.includes(x.kind)) {
                      const avail = available(src, x.site);
                      if (+l.qty > avail)
                        return (
                          <small className="outStock">
                            Only {avail} {src.unit} available
                          </small>
                        );
                    }
                    return null;
                  })()}
                </div>
              ))}
              {!x.lines.length && <p>Add products to begin</p>}
              <div className="row">
                Subtotal <b>{M(calc.subtotal)}</b>
              </div>
              <div className="row">
                Discount (₹) · F10
                <input
                  aria-label="Discount"
                  disabled={making}
                  id="discount"
                  type="number"
                  min="0"
                  value={x.discount}
                  onChange={(e) => X({ ...x, discount: e.target.value })}
                />
              </div>
              {x.kind === "Sales return" && calc.reward && (
                <p>Points adjustment {calc.reward.earned - calc.reward.used}</p>
              )}
              {x.kind === "Sale" && <Offers db={db} x={x} X={X} calc={calc} />}
              <div className="row">
                GST {s.inclusive ? "(included)" : ""}
                <b>{M(calc.tax)}</b>
              </div>
            </>
          )}
          </div>
          <div className="checkoutFoot">
          {x.kind === "Sale" && (
            <div className="actions">
              {allowedKind("KOT") && (
                <button onClick={kitchen}>
                  <I.Utensils />
                  {x.sent?.length ? "Send changes" : "Kitchen ticket"} · Ctrl J
                </button>
              )}
              <button onClick={split}>
                <I.Split />
                Split bill · Ctrl L
              </button>
              {(x.lines.length > 0 ||
                x.sent?.length > 0 ||
                db.held.some((h) => h.id === x.id)) && (
                <button onClick={() => modal("Cancel order")}>
                  Cancel order
                </button>
              )}
            </div>
          )}
          <h2 className="row">
            {calc.reward?.gift ? "After voucher" : "Total"}{" "}
            <span className={calc.error ? "outStock" : ""}>
              {calc.error || M(payTotal)}
            </span>
          </h2>
          <div className="row">
            <button
              disabled={(!x.lines.length && !x.amount) || !!calc.error}
              onClick={() => commit(true)}
            >
              Save & print · F9
            </button>
            {x.kind === "Sales order" ? (
              <button className="primary" onClick={() => commit()}>
                Save sales order
              </button>
            ) : x.kind === "Purchase order" ? (
              <button className="primary" onClick={() => commit()}>
                Submit for approval
              </button>
            ) : making || x.kind === "Adjustment" ? (
              <button className="primary" onClick={() => commit()}>
                Post · Ctrl Enter
              </button>
            ) : (
              <button
                className="primary"
                disabled={
                  (!x.lines.length && !x.amount) ||
                  !!calc.error ||
                  [
                    "Quotation",
                    "Proforma",
                    "Delivery challan",
                    "KOT",
                  ].includes(x.kind)
                }
                onClick={() => modal("Payment")}
              >
                Payment · F8
              </button>
            )}
          </div>
          </div>
        </article>
      </div>
    );
  }
  function reports() {
    const a = filter(docs, q).filter(
      (d) =>
        (!map[page] || map[page].includes(d.kind)) &&
        (!range.from || d.date >= range.from) &&
        (!range.to || d.date <= range.to),
    );

    let net = (k) =>
      sum(
        a.filter((d) => d.kind === k),
        (d) => d.total,
      );
    return (
      <article>
        <div className="row">
          {search}
          <button
            onClick={() =>
              csv([
                [
                  "Number",
                  "Type",
                  "Date",
                  "Party",
                  "GSTIN",
                  "Net",
                  "CGST",
                  "SGST",
                  "IGST",
                  "Total",
                  "Paid at issue",
                  "Current due",
                  "Applied to",
                  "Method",
                  "Second method",
                  "Second amount",
                ],
                ...a.map((d) => [
                  d.no,
                  d.kind,
                  d.date,
                  d.person?.name,
                  d.person?.gst,
                  d.net / 100,
                  d.cgst / 100,
                  d.sgst / 100,
                  d.igst / 100,
                  d.total / 100,
                  d.paid / 100,
                  due.has(d.id) ? outstanding(d) / 100 : "",
                  d.allocations
                    ?.map((p) => p.no + " " + p.amount / 100)
                    .join(", "),
                  d.method,
                  d.second ? d.secondary || "UPI" : "",
                  d.second || 0,
                ]),
              ], page)
            }
          >
            <I.Download /> CSV
          </button>
        </div>
        <div className="row" style={{ alignItems: "end" }}>
          <div style={{ flex: 1 }}>
            <Form
              v={range}
              set={F}
              fields={[
                ["from", "From", "date"],
                ["to", "To", "date"],
              ]}
            />
          </div>
          {(range.from || range.to) && (
            <button
              style={{ marginBottom: 16 }}
              onClick={() => F({ from: "", to: "" })}
            >
              Clear dates
            </button>
          )}
        </div>
        <div className="tabs">
          {map[page]
            ?.filter((k) => types.includes(k) && allowedKind(k))
            .map((k) => (
              <button key={k} onClick={() => start(k)}>
                + {k}
              </button>
            ))}
        </div>
        {page === "Reports" && (
          <>
            <div className="row">
              <h3>Net payments by method</h3>
              <button
                onClick={() => {
                  Q("");
                  F({ from: today, to: today });
                }}
              >
                Today's closing
              </button>
            </div>
            <div className="tabs">
              {Object.entries(tenderTotals(a)).map(([method, n]) => (
                <span key={method}>
                  {method} <b>{M(n)}</b>
                </span>
              ))}
            </div>
            <small>
              Filtered receipts less payouts, expenses and refunds. Excludes
              opening cash.
            </small>
          </>
        )}
        {page === "Reports" && (
          <p>
            Net sales {M(net("Sale") - net("Sales return"))} · Purchases{" "}
            {M(net("Purchase") - net("Purchase return"))} · Expenses{" "}
            {M(net("Expense"))} · Gross profit{" "}
            {M(
              sum(
                a,
                (d) =>
                  (d.kind === "Sale" ? 1 : d.kind === "Sales return" ? -1 : 0) *
                  (d.net -
                    sum(d.lines, (l) =>
                      l.service ? 0 : Math.round((l.cost || 0) * l.qty),
                    )),
              ),
            )}
          </p>
        )}
        {table(a)}
      </article>
    );
  }
  async function staffList() {
    modal("Staff accounts", { members: await desk("members") });
  }
  function settings() {
    let v = prefs,
      V = G;
    let devices = [["", "Ask each time"], ...printers.map((n) => [n, n])];
    return (
      <article>
        {desk && (
          <>
            <h3>Account</h3>
            <div className="tabs">
              <b>
                {demo ? "Demo" : username} · {role}
              </b>
              {!demo && (
                <button onClick={() => modal("Change password")}>
                  Change password
                </button>
              )}
              <button onClick={login}>Sign out or switch company</button>
            </div>
          </>
        )}
        <h3>Appearance</h3>
        <div className="tabs">
          <button
            onClick={() => {
              Z(!compact);
              localStorage.density = compact ? "regular" : "compact";
            }}
          >
            Density · {compact ? "Compact" : "Regular"}
          </button>
          <button onClick={keys.F1[1]}>Keyboard shortcuts</button>
          <button onClick={keys["Ctrl+i"][1]}>
            <I.Info size={16} /> About Omega Books
          </button>
        </div>
        <div className="tabs">
          {["System", "Light", "Dark"].map((n) => (
            <button
              key={n}
              className={theme === n ? "active" : ""}
              onClick={() => {
                T(n);
                localStorage.theme = n;
              }}
            >
              {n}
            </button>
          ))}
        </div>
        {owner && (
          <>
            <div className="row">
              <h3>Company & billing</h3>
              <button className="primary" onClick={() => preview(sample(s))}>
                <I.PanelsTopLeft />
                Invoice designer
              </button>
            </div>
            <p>
              Save business details first. The designer uses saved company
              information.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save(
                  {
                    ...db,
                    settings: {
                      ...v,
                      tables:
                        v.tables === "" || v.tables === undefined
                          ? undefined
                          : +v.tables,
                    },
                  },
                  "Settings",
                );
              }}
            >
              <Form
                v={v}
                set={V}
                fields={[
                  ["name", "Business name", "text", { required: true }],
                  [
                    "industry",
                    "Business type",
                    [
                      "Retail",
                      "Restaurant",
                      "Manufacturer",
                      "Services",
                      "Wholesale",
                    ],
                  ],
                  ["manufacturing", "Manufacturing module", "checkbox"],
                  ["restaurant", "Restaurant module", "checkbox"],
                  [
                    "tables",
                    "Dining tables (1–100)",
                    "number",
                    { min: 1, max: 100, step: 1, placeholder: "10" },
                  ],
                  ["address", "Address"],
                  ["city", "City"],
                  ["pin", "PIN code"],
                  ["state", "State"],
                  ["gst", "GSTIN"],
                  ["tax", "Tax scheme", ["Regular", "Composition", "Non-GST"]],
                  ["inclusive", "Prices include tax", "checkbox"],
                  ["irn", "Require IRN for registered customers", "checkbox"],
                  ["paper", "Fallback paper", papers],
                  ["template", "Fallback template", templates],
                  ["upi", "UPI ID"],
                  ["bank", "Bank details"],
                  ["terms", "Footer"],
                  ["printer", "Invoice printer", devices],
                  ["thermal", "Thermal printer", devices],
                  ["kitchen", "Kitchen printer", devices],
                ]}
              />
              <button id="submit" className="primary">
                Save settings
              </button>
            </form>
            {desk && (
              <>
                {!demo && <LanHost flash={flash} setNetwork={setNetwork} />}
                <h3>Security & data</h3>
                <BackupControls desk={desk} flash={flash} />
                <p>Company records and daily backups · {location}</p>
                <div className="tabs">
                  {!demo && (
                    <button onClick={() => run(staffList)}>Manage staff</button>
                  )}
                  <button
                    onClick={() =>
                      run(async () =>
                        modal("Audit", { rows: await desk("log") }),
                      )
                    }
                  >
                    Audit log
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        if (await desk("backup")) flash("Backup saved");
                      })
                    }
                  >
                    Back up
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        let res = await desk("restore");
                        if (res) {
                          const data = res.data || res;
                          D(data);
                          X(blank());
                          go("Overview");
                          flash(
                            res.safetyFile
                              ? "Backup restored · Safety copy: " + res.safetyFile
                              : "Backup restored",
                          );
                        }
                      })
                    }
                  >
                    Restore
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </article>
    );
  }
  function submit(e) {
    e.preventDefault();
    run(async () => {
      if (popup === "Unlock") {
        await desk("unlock", v.password || "");
        setLocked(false);
        V({});
        B("");
        flash("Unlocked");
        return;
      }
      if (popup === "Company" && v.recover) {
        if (v.password !== v.confirm)
          throw Error("Passwords do not match");
        const res = await desk(
          "recover",
          v.company,
          v.recoveryCode,
          v.password,
        );
        modal("Recovery code", {
          code: res.recoveryCode,
          reset: true,
          user: res.user,
        });
        return;
      }
      if (popup === "Company" && !v.lan && v.company === "+") {
        const trimmed = v.name?.trim();
        if (!trimmed || companies.includes(trimmed) || trimmed === "Demo")
          throw Error("Choose a unique company name");
        if (v.password !== v.confirm)
          throw Error("Passwords do not match");
      }
      if (popup === "Company")
        return open(
          v.lan ? "LAN" : v.company === "+" ? v.name.trim() : v.company,
          v.user,
          v.password || "",
          !v.lan && v.company === "+",
        );
      if (popup === "Change password") {
        if (v.next !== v.repeat) throw Error("New passwords do not match");
        await desk("password", v.current, v.next);
        V({});
        B("");
        flash("Password changed");
        return;
      }
      if (popup === "Edit staff") {
        await desk("access", v.name, v.role, !!v.enabled, v.password);
        await staffList();
        return;
      }
      if (popup === "Staff") {
        await desk("staff", v.name.trim(), v.password, v.role);
        await staffList();
        return;
      }
      if (popup === "Item") {
        const bom = (v.bom || []).map((p) => ({ ...p, qty: +p.qty }));
        if (
          items.some(
            (i) =>
              i.id !== v.id &&
              ((v.sku && i.sku === v.sku) ||
                (v.barcode && v.barcode === i.barcode)),
          )
        )
          throw Error("Duplicate code");
        if (
          bom.some((p) => !p.id || !(p.qty > 0)) ||
          new Set(bom.map((p) => p.id)).size !== bom.length
        )
          throw Error("Check recipe");
        let i = {
          ...v,
          bom,
          stock: +(v.stock || 0),
          rate: +(v.rate || 0),
          reorder:
            v.reorder === "" || v.reorder === undefined
              ? undefined
              : +v.reorder,
          price: paise(v.sell || 0),
          cost: paise(v.buy || 0),
        };
        return save(
          { ...db, items: [i, ...items.filter((p) => p.id !== i.id)] },
          "Inventory",
        );
      }
      if (popup === "Party") {
        const partyRecord = {
          ...v,
          limit: v.limit === "" || v.limit === undefined ? 0 : +v.limit,
        };
        return save(
          {
            ...db,
            parties: [partyRecord, ...parties.filter((p) => p.id !== v.id)],
          },
          "Party",
        );
      }
    });
  }
  const required = { required: true };
  function dialogBody() {
    if (popup === "Cancel order")
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            transact("void", { reason: v.reason });
          }}
        >
          <p>
            Remove this order without charging or changing stock. Previously
            sent items will get a cancellation ticket.
          </p>
          <Form
            v={v}
            set={V}
            fields={[["reason", "Reason", "text", required]]}
          />
          <button>Confirm cancellation</button>
        </form>
      );
    if (popup === "Move table")
      return (
        <>
          <p>Move {v.order.table} to a free table.</p>
          <div className="tabs">
            {tables
              .filter((t) => !orders.some((h) => h.table === t))
              .map((t) => (
                <button
                  key={t}
                  onClick={() => transact("move", { to: t }, v.order)}
                >
                  {t}
                </button>
              ))}
            {tables.every((t) => orders.some((h) => h.table === t)) &&
              "No free tables"}
          </div>
        </>
      );
    if (popup === "Split bill") {
      let part: any,
        error = "";
      try {
        part = splitOrder(db, x, v.counts);
      } catch (e) {
        error = e.message;
      }
      const orderTotal = calc.error ? 0 : calc.total;
      return (
        <>
          <p>
            Enter quantities for this guest. Remaining items stay on hold. The
            discount is shared by item value.
          </p>
          {orderTotal > 0 && (
            <div className="tabs">
              <small>Equal share guide:</small>
              {[2, 3, 4].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => flash(`÷ ${n} guests = ${M(Math.round(orderTotal / n))} each`)}
                >
                  {n} ways ({M(Math.round(orderTotal / n))})
                </button>
              ))}
            </div>
          )}
          {x.lines.map((l, idx) => (
            <label className="row splitline" key={l.id + "-" + idx}>
              <b>
                {l.name}
                {l.batch ? " (" + l.batch + ")" : ""} · {l.qty} available
              </b>
              <input
                aria-label={"Bill " + l.name}
                type="number"
                min="0"
                max={l.qty}
                step=".001"
                placeholder="0"
                value={v.counts[String(idx)] ?? ""}
                onChange={(e) =>
                  V({ ...v, counts: { ...v.counts, [String(idx)]: e.target.value } })
                }
              />
            </label>
          ))}
          <Form
            v={v}
            set={V}
            fields={[
              ["method", "Payment method", ["Cash", "UPI", "Card", "Bank"]],
            ]}
          />
          {part ? (
            <>
              <p>Remaining {M(quote(db, part.remaining).total)}</p>
              <button className="primary" onClick={() => transact("split", v)}>
                Charge {M(quote(db, part.bill).total)} & preview
              </button>
            </>
          ) : (
            <p className="alert" role="alert">{error}</p>
          )}
        </>
      );
    }

    if (popup === "Search") {
      let a = filter(commands, v.query).slice(0, 40);
      return (
        <>
          <input
            placeholder="Search commands, products, parties, bills…"
            value={v.query}
            onChange={(e) => V({ query: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") a[0]?.fn();
            }}
          />
          {a.map((c, i) => (
            <button className="result" key={i} onClick={c.fn}>
              {c.name}
              <I.CornerDownLeft />
            </button>
          ))}
        </>
      );
    }
    if (popup === "About Omega Books")
      return (
        <section className="aboutBooks">
          <img width="84" height="84" src="mark.svg" alt="" />
          <h2>Omega Books</h2>
          <strong>Version {appVersion} · Preview</strong>
          <p>
            Offline billing, stock and accounts for shops, workshops,
            restaurants and service businesses.
          </p>
          <dl>
            <div>
              <dt>
                <I.Monitor /> Workspace
              </dt>
              <dd>
                {!desk
                  ? "Browser demo"
                  : demo
                    ? "Demo company"
                    : network
                      ? offline
                        ? "LAN unavailable"
                        : network
                      : "Local desktop"}
              </dd>
            </div>
            <div>
              <dt>
                <I.Database /> Records
              </dt>
              <dd>
                {!desk
                  ? "Browser storage"
                  : network === "LAN staff"
                    ? "Host computer"
                    : "Local SQLite"}
              </dd>
            </div>
            <div>
              <dt>
                <I.Printer /> Invoice formats
              </dt>
              <dd>A4 · A5 · 58 / 80 mm</dd>
            </div>
          </dl>
          <button
            onClick={() =>
              navigator.clipboard
                .writeText("Omega Books " + appVersion)
                .then(() => flash("Version copied"))
                .catch(flash)
            }
          >
            <I.Copy size={16} /> Copy version
          </button>
        </section>
      );
    if (popup === "Desktop features")
      return (
        <>
          <p>
            Multi-company switching, Staff accounts, Scheduled Backups, LAN
            sharing, and Direct NIC filing are available in the Windows desktop
            app.
          </p>
          <p>
            This browser preview stores demo data locally in your browser. Use
            Settings to customize appearance, density, and invoice templates.
          </p>
          <div className="tabs">
            <button className="primary" onClick={() => go("Settings")}>
              Open Settings
            </button>
            <button onClick={() => B("")}>Close</button>
          </div>
        </>
      );
    if (popup === "Recovery code")
      return (
        <>
          <p>
            {v.reset
              ? `Owner password for ${v.user} has been reset. Save this NEW one-time recovery code:`
              : "Save this one-time Owner recovery code in a safe place outside this computer. It is the only way to reset a forgotten Owner password."}
          </p>
          <input
            readOnly
            aria-label="Owner recovery code"
            value={v.code}
            onFocus={(e) => e.target.select()}
            style={{ width: "100%", fontFamily: "monospace", fontSize: 16, textAlign: "center", marginBottom: 12 }}
          />
          <div className="tabs">
            <button
              type="button"
              onClick={() =>
                navigator.clipboard
                  .writeText(v.code)
                  .then(() => flash("Recovery code copied"))
                  .catch(flash)
              }
            >
              <I.Copy size={16} /> Copy code
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => (v.reset ? login() : B(""))}
            >
              {v.reset ? "Back to sign in" : "I saved this code"}
            </button>
          </div>
        </>
      );
    if (popup === "Keyboard")
      return (
        <>
          <p>
            Select a key field and press F1–F12 or Ctrl + letter. Existing
            assignments swap. Press Escape inside a field to cancel editing.
          </p>
          <button
            onClick={() => {
              Y({});
              localStorage.shortcuts = "{}";
            }}
          >
            Reset shortcuts
          </button>
          <Table
            heads={["Key", "Action"]}
            rows={Object.entries(keys).map(([k, v]: any) => [
              <input
                readOnly
                aria-label={"Shortcut for " + v[0]}
                data-capture={k}
                value={bindings[k] || k}
              />,
              v[0],
            ])}
          />
        </>
      );
    if (popup === "Staff accounts")
      return (
        <>
          <p>
            Managers maintain operating records. Cashiers can bill, hold orders
            and create quotations. Both can view reports.
          </p>
          <button
            className="primary"
            onClick={() => modal("Staff", { role: "Cashier" })}
          >
            Add staff
          </button>
          {v.members.map((m) => (
            <button
              disabled={m.role === "Owner"}
              className="result"
              key={m.name}
              onClick={() => modal("Edit staff", m)}
            >
              <b>{m.name}</b>
              <span>
                {m.role} · {m.enabled ? "Active" : "Disabled"}
              </span>
            </button>
          ))}
        </>
      );
    if (popup === "Audit")
      return (
        <Table
          heads={["When", "User", "Action"]}
          rows={v.rows.map((r) => [
            new Date(r.at).toLocaleString(),
            r.user,
            r.action,
          ])}
        />
      );
    if (popup === "Held bills")
      return db.held.length ? (
        db.held.map((h) => {
          const pName = parties.find((p) => p.id === h.party)?.name || "";
          const summary = cash.includes(h.kind)
            ? "Amount " + M(paise(h.amount || 0))
            : h.lines.length + " items";
          return (
            <div className="row" key={h.id} style={{ borderBottom: "1px solid var(--border)", padding: "6px 0" }}>
              <button
                className="result"
                style={{ flex: 1 }}
                onClick={() => recall(h)}
              >
                <span>
                  <b>{h.kind}</b> · {h.table || h.date}
                  {pName ? " · " + pName : ""} · {summary}
                </span>
                <b>{M(heldTotal(h))}</b>
              </button>
              <button
                type="button"
                aria-label={"Discard held " + h.kind}
                onClick={() => {
                  if (!confirm("Discard this held " + h.kind.toLowerCase() + "?"))
                    return;
                  save(
                    { ...db, held: db.held.filter((row) => row.id !== h.id) },
                    "Hold",
                    () => {
                      if (x.id === h.id) X(blank());
                    },
                  );
                }}
              >
                Discard
              </button>
            </div>
          );
        })
      ) : (
        <p>No held bills</p>
      );
    if (popup === "IRP preview")
      return <Supply nic={nicControls(x)} d={v} Form={Form} draft />;
    if (popup === "Payment")
      return (
        <>
          <h2>{calc.error || M(payTotal)}</h2>
          {x.kind === "Sale" &&
            parties.find((p) => p.id === x.party)?.gst &&
            role !== "Cashier" && (
              <button
                type="button"
                onClick={() =>
                  run(() => modal("IRP preview", irpPreview(db, x)))
                }
              >
                E-invoice · NIC / JSON
              </button>
            )}
          {!!calc.reward?.gift && (
            <p>
              Bill {M(calc.total)} · Voucher {M(calc.reward.gift)} · Remaining{" "}
              {M(payTotal)}
            </p>
          )}
          {x.kind === "Sale" && (
            <div className="tabs">
              {["Cash", "UPI", "Card"].map((m, j) => (
                <button
                  key={m}
                  className={x.method === m ? "active" : ""}
                  onClick={() => payVia(m)}
                >
                  {m} · Ctrl {j + 1}
                </button>
              ))}
            </div>
          )}
          {x.kind === "Sale" && (
            <div className="tabs">
              {[
                ...new Set([
                  payTotal,
                  ...[10000, 50000, 100000].map(
                    (n) => Math.ceil(payTotal / n) * n,
                  ),
                ]),
              ].map((n) => (
                <button
                  key={n}
                  onClick={() =>
                    X({
                      ...x,
                      method: "Cash",
                      paid: n / 100,
                      second: 0,
                      secondary: "UPI",
                    })
                  }
                >
                  {n === payTotal ? "Exact cash" : M(n)}
                </button>
              ))}
            </div>
          )}
          <Form
            v={x}
            set={(n) =>
              X(
                n.method === x.method
                  ? n
                  : {
                      ...n,
                      second: 0,
                      secondary: n.method === "UPI" ? "Cash" : "UPI",
                    },
              )
            }
            fields={[
              [
                "method",
                "Payment method",
                cash.includes(x.kind)
                  ? methods.filter((m) => m !== "Credit")
                  : methods,
              ],
              ...((x.method === "Bank" || x.secondary === "Bank") &&
              bankNames(db).length > 1
                ? [["bankAccount", "Bank account", bankNames(db)]]
                : []),
              [
                "paid",
                "Tendered ₹ (blank = full)",
                "number",
                { disabled: x.method === "Credit" || cash.includes(x.kind) },
              ],
              ...(x.method === "Credit"
                ? []
                : [
                    [
                      "secondary",
                      "Second method",
                      [
                        ...new Set([
                          x.method === "UPI" ? "Cash" : "UPI",
                          ...methods.filter(
                            (m) => m !== x.method && m !== "Credit",
                          ),
                        ]),
                      ],
                    ],
                    ["second", "Included in tendered ₹", "number"],
                  ]),
            ]}
          />
          {(() => {
            if (x.method === "Credit")
              return <p>Credit sale · Full {M(payTotal)} due</p>;
            const tendered = x.paid === "" ? payTotal : paise(x.paid);
            const secondAmt = paise(x.second || 0);
            const primaryAmt = Math.max(0, Math.min(tendered, payTotal) - secondAmt);
            const diff = tendered - payTotal;
            return (
              <p className={diff < 0 ? "lowStock" : ""}>
                {secondAmt > 0
                  ? `${x.method} ${M(primaryAmt)} + ${x.secondary || "UPI"} ${M(secondAmt)} · `
                  : x.paid === ""
                    ? "Full amount · "
                    : ""}
                {x.paid === "" && !secondAmt
                  ? M(payTotal)
                  : diff < 0
                    ? `Due ${M(Math.abs(diff))}`
                    : `Change ${M(diff)}`}
              </p>
            );
          })()}
          <div className="row">
            <button onClick={() => commit()}>Save · Ctrl Enter</button>
            <button className="primary" onClick={() => commit(true)}>
              Save & print · F9
            </button>
          </div>
        </>
      );
    if (popup === "Print preview")
      return (
        <Designer
          v={v}
          set={V}
          settings={s}
          printers={printers}
          owner={owner}
          save={designDefaults}
          print={printing}
          Form={Form}
          Picture={Picture}
          kindList={[
            "Sale",
            "Sales order",
            "Quotation",
            "Proforma",
            "Delivery challan",
            "Purchase",
            "Purchase order",
            "Goods receipt",
            "Sales return",
            "Purchase return",
            "Receipt",
            "Supplier payment",
            "Expense",
            "Production",
            "Adjustment",
            "Gift issue",
            "KOT",
          ]}
          changeKind={(kind) =>
            V({
              ...sample(v.settings, kind),
              layoutDraft: v.layoutDraft,
              design:
                v.layoutDraft?.[kind]?.[printOptions(s, kind).paper] ||
                printOptions(s, kind),
            })
          }
          balance={outstanding(v)}
        >
          {!v.sample && (
            <>
              {due.has(v.id) && outstanding(v) > 0 && role !== "Cashier" && (
                <button
                  onClick={() => {
                    if (
                      (x.lines.length || x.amount) &&
                      !confirm("Replace current draft?")
                    )
                      return;
                    X({
                      ...blank(
                        v.kind === "Sale" ? "Receipt" : "Supplier payment",
                      ),
                      party: v.party,
                      target: v.id,
                      amount: outstanding(v) / 100,
                      date: v.date > date() ? v.date : date(),
                    });
                    go(pos);
                  }}
                >
                  Settle {M(outstanding(v))}
                </button>
              )}
              {["Purchase order", "Goods receipt"].includes(v.kind) &&
                role !== "Cashier" && (
                  <button onClick={() => go("Procurement")}>
                    Open procurement
                  </button>
                )}
              {(v.kind === "Sales order" || v.salesOrderId) &&
                role !== "Cashier" && (
                  <button onClick={() => go("Fulfilment")}>
                    Open fulfilment
                  </button>
                )}
              {["Proforma", "Quotation"].includes(v.kind) &&
                role !== "Cashier" && (
                  <button
                    onClick={() => {
                      if (
                        (x.lines.length || x.amount) &&
                        !confirm("Replace current draft?")
                      )
                        return;
                      X({
                        ...blank("Sales order"),
                        lines: v.lines,
                        party: v.party,
                        site: v.site,
                        place: v.place,
                        inter: v.inter,
                        discount: v.discount,
                        note: "From " + v.no,
                      });
                      go(pos);
                    }}
                  >
                    Create sales order
                  </button>
                )}
              {!v.invoiceId &&
                ["Proforma", "Quotation", "Delivery challan"].includes(
                  v.kind,
                ) &&
                role !== "Cashier" && (
                  <button
                    onClick={() => {
                      if (
                        (x.lines.length || x.amount) &&
                        !confirm("Replace current draft?")
                      )
                        return;
                      X({
                        ...blank("Sale"),
                        lines: v.lines,
                        site: v.site,
                        party: v.party,
                        inter: v.inter,
                        discount: v.discount,
                        note: "From " + v.no,
                        place: v.place,
                      });
                      go(pos);
                    }}
                  >
                    Convert to sale
                  </button>
                )}
              {types.includes(v.kind) && allowedKind(v.kind) && (
                <button onClick={() => keys["Ctrl+d"][1]()}>Duplicate</button>
              )}
            </>
          )}
        </Designer>
      );
    return (
      <form onSubmit={submit}>
        {popup === "Company" && desk && (
          <div className="tabs">
            <button
              type="button"
              className={!v.lan && !v.recover ? "primary" : ""}
              onClick={() =>
                V({
                  company: companies.find((n) => n !== "Demo") || "Demo",
                  user: "Owner",
                })
              }
            >
              This computer
            </button>
            <button
              type="button"
              className={v.lan ? "primary" : ""}
              onClick={() => V({ lan: true, user: "" })}
            >
              <I.Network size={16} /> Join LAN
            </button>
            {companies.some((n) => n !== "Demo") && (
              <button
                type="button"
                className={v.recover ? "primary" : ""}
                onClick={() =>
                  V({
                    recover: true,
                    company: companies.find((n) => n !== "Demo") || "",
                    recoveryCode: "",
                    password: "",
                    confirm: "",
                  })
                }
              >
                Forgot owner password
              </button>
            )}
          </div>
        )}
        {popup === "Unlock" ? (
          <>
            <p>
              Session locked for <b>{username}</b>. LAN sharing continues in the
              background.
            </p>
            <Form
              v={v}
              set={V}
              fields={[["password", "Password", "password", required]]}
            />
          </>
        ) : popup === "Company" && v.recover ? (
          <>
            <p>
              Enter the one-time Owner recovery code saved when this company was
              created.
            </p>
            <Form
              v={v}
              set={V}
              fields={[
                [
                  "company",
                  "Company",
                  companies.filter((n) => n !== "Demo").map((n) => [n, n]),
                ],
                ["recoveryCode", "Recovery code", "text", required],
                [
                  "password",
                  "New password",
                  "password",
                  { required: true, minLength: 6 },
                ],
                [
                  "confirm",
                  "Confirm new password",
                  "password",
                  { required: true, minLength: 6 },
                ],
              ]}
            />
          </>
        ) : popup === "Company" && v.lan ? (
          <>
            <p>
              Get the code from Settings on the host. Use your Manager or
              Cashier account.
            </p>
            <Form
              v={v}
              set={V}
              fields={[
                ["code", "LAN code", "text", required],
                ["user", "Username", "text", required],
                ["password", "Password", "password", required],
              ]}
            />
          </>
        ) : popup === "Company" ? (
          <>
            <Form
              v={v}
              set={(n) =>
                V(n.company !== v.company ? { ...n, password: "", confirm: "" } : n)
              }
              fields={[
                [
                  "company",
                  "Company",
                  [
                    ["Demo", "Demo · Orbit Electronics"],
                    ...companies.filter((n) => n !== "Demo").map((n) => [n, n]),
                    ["+", "Create new company"],
                  ],
                ],
                ...(v.company === "+"
                  ? [
                      ["name", "Company name", "text", required],
                      [
                        "industry",
                        "Business type",
                        [
                          "Retail",
                          "Restaurant",
                          "Manufacturer",
                          "Services",
                          "Wholesale",
                        ],
                      ],
                      ["state", "Home state"],
                      [
                        "tax",
                        "Tax scheme",
                        ["Regular", "Composition", "Non-GST"],
                      ],
                      ["gst", "GSTIN"],
                      [
                        "paper",
                        "Default paper",
                        [["", "Industry default"], ...papers.map((p) => [p, p])],
                      ],
                    ]
                  : []),
                ...(v.company !== "Demo"
                  ? [
                      ["user", "Username", "text", required],
                      [
                        "password",
                        "Password",
                        v.showPw ? "text" : "password",
                        { required: true, minLength: 6 },
                      ],
                      ...(v.company === "+"
                        ? [
                            [
                              "confirm",
                              "Confirm password",
                              v.showPw ? "text" : "password",
                              { required: true, minLength: 6 },
                            ],
                          ]
                        : []),
                    ]
                  : []),
              ]}
            />
            {v.company !== "Demo" && (
              <label className="row" style={{ justifyContent: "flex-start", marginBottom: 8 }}>
                <input
                  type="checkbox"
                  checked={!!v.showPw}
                  onChange={(e) => V({ ...v, showPw: e.target.checked })}
                />
                Show password
              </label>
            )}
          </>
        ) : popup === "Change password" ? (
          <Form
            v={v}
            set={V}
            fields={[
              ["current", "Current password", "password", required],
              [
                "next",
                "New password",
                "password",
                { ...required, minLength: 6 },
              ],
              ["repeat", "Repeat password", "password", required],
            ]}
          />
        ) : popup === "Edit staff" ? (
          <>
            <h3>{v.name}</h3>
            <Form
              v={v}
              set={V}
              fields={[
                ["role", "Role", ["Cashier", "Manager"]],
                ["enabled", "Access enabled", "checkbox"],
                [
                  "password",
                  "Reset password (optional)",
                  "password",
                  { minLength: 6 },
                ],
              ]}
            />
          </>
        ) : popup === "Staff" ? (
          <Form
            v={v}
            set={V}
            fields={[
              ["name", "Username", "text", required],
              [
                "password",
                "Password",
                "password",
                { required: true, minLength: 6 },
              ],
              ["role", "Role", ["Cashier", "Manager"]],
            ]}
          />
        ) : popup === "Party" ? (
          <>
            <Form
              v={v}
              set={V}
              fields={[
                ["name", "Name", "text", required],
                ["type", "Type", ["Customer", "Supplier", "Both"]],
                ["phone", "Phone"],
                ["gst", "GSTIN"],
                ["address", "Address"],
                ["city", "City"],
                ["pin", "PIN code"],
                ["limit", "Credit limit ₹", "number"],
              ]}
            />
            <Table
              heads={["Document", "Date", "Balance change"]}
              rows={docs
                .filter((d) => d.party === v.id)
                .map((d) => [d.no, d.date, M(delta(d))])}
            />
          </>
        ) : (
          <>
            <datalist id="cat-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <datalist id="wh-list">
              {warehouses(db).map((w) => (
                <option key={w.id || "main"} value={w.name} />
              ))}
            </datalist>
            <Form
              v={v}
              set={V}
              fields={[
                ["name", "Name", "text", required],
                ["category", "Category", "text", { list: "cat-list" }],
                ["sku", "SKU"],
                ["barcode", "Barcode"],
                ["sell", "Selling price ₹", "number"],
                ["buy", "Cost ₹", "number"],
                [
                  "stock",
                  "Stock",
                  "number",
                  { disabled: items.some((i) => i.id === v.id), step: 0.001 },
                ],
                [
                  "reorder",
                  "Low stock threshold",
                  "number",
                  { placeholder: "5" },
                ],
                ["unit", "Unit"],
                ["rate", "GST %", "number", { max: 100 }],
                ["hsn", "HSN / SAC"],
                ...(!v.tracking
                  ? [
                      ["batch", "Batch"],
                      ["expiry", "Expiry", "date"],
                    ]
                  : []),
                ["warehouse", "Warehouse", "text", { list: "wh-list" }],
                ["fav", "Favourite", "checkbox"],
                ["service", "Service", "checkbox"],
              ]}
            />
            <Picture v={v} set={V} onError={flash} />
            {items.some((i) => i.id === v.id) && !v.service && (
              <>
                <h3>Stock history</h3>
                <p>
                  Use Adjust stock in Inventory for corrections. Entries appear
                  in posting order, newest first.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    csv(
                      [
                        ["Date", "Document", "Type", "Change", "Balance"],
                        ...stockHistory(v, docs),
                      ],
                      "Stock-" + (v.sku || v.name),
                    )
                  }
                >
                  Export stock history
                </button>
                <Table
                  heads={["Date", "Document", "Type", "Change", "Balance"]}
                  rows={stockHistory(v, docs).slice(0, 10)}
                />
              </>
            )}
            <h3>Bill of materials</h3>
            {v.bom?.map((p, j) => (
              <div key={j} className="row">
                <Form
                  v={p}
                  set={(o) =>
                    V({ ...v, bom: v.bom.map((b, k) => (j === k ? o : b)) })
                  }
                  fields={[
                    [
                      "id",
                      "Component",
                      [
                        ["", "Choose"],
                        ...items
                          .filter((i) => i.id !== v.id && !i.service)
                          .map((i) => [i.id, i.name]),
                      ],
                    ],
                    ["qty", "Quantity", "number"],
                  ]}
                />
                <button
                  type="button"
                  aria-label="Remove component"
                  onClick={() =>
                    V({ ...v, bom: v.bom.filter((_, k) => k !== j) })
                  }
                >
                  −
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => V({ ...v, bom: [...v.bom, { id: "", qty: 1 }] })}
            >
              + Component
            </button>
          </>
        )}
        <div className="modalFoot">
          <button id="submit" className="primary">
            {popup === "Unlock"
              ? "Unlock"
              : popup === "Company"
                ? v.recover
                  ? "Reset password"
                  : v.lan
                    ? "Connect"
                    : v.company === "+"
                      ? "Create company"
                      : "Open company"
                : "Save"}
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className={"app " + theme + (compact ? " compact" : "")}>
      {db && (
        <>
          <aside aria-label="Main navigation">
            <nav style={{ display: "contents" }}>
            <div className="brand">
              <span>
                <img width="36" height="36" src="mark.svg" alt="" />
              </span>
              <b>Omega Books</b>
            </div>
            {pages.map((p, i) => {
              if (!visiblePage(p)) return null;
              const Icon = icons[p];
              return (
                <React.Fragment key={p}>
                  {(["Sales", "Reports"].includes(p) ||
                    p ===
                      (visiblePage("Manufacturing")
                        ? "Manufacturing"
                        : "Restaurant")) && (
                    <small>
                      {p === "Sales"
                        ? "Business"
                        : p === "Manufacturing" || p === "Restaurant"
                          ? "Operations"
                          : "Insights"}
                    </small>
                  )}
                  <button
                    title={p}
                    aria-current={page === p ? "page" : undefined}
                    className={page === p ? "active" : ""}
                    onClick={() => go(p)}
                  >
                    <Icon />
                    <span>{p}</span>
                  </button>
                </React.Fragment>
              );
            })}
            <button
              title="Switch or create company"
              className="company"
              onClick={() => (desk ? login() : modal("Desktop features"))}
            >
              <b>{s.name.slice(0, 2).toUpperCase()}</b>
              <span>
                {s.name}
                <small>
                  {demo ? "Demo company" : role + " · " + s.industry}
                </small>
              </span>
              <I.ChevronsUpDown />
            </button>
            </nav>
          </aside>
          <div className="body">
            <header>
              {network && (
                <button
                  title={offline ? "Reconnect to LAN host" : "Switch company or disconnect"}
                  onClick={() => run(offline ? reconnectLan : login)}
                >
                  <I.Network size={16} />
                  {offline ? "LAN unavailable · Reconnect" : network}
                </button>
              )}
              <button
                title="Sidebar"
                aria-label="Toggle sidebar"
                onClick={keys["Ctrl+b"][1]}
              >
                <I.PanelLeft />
              </button>
              <button className="search" onClick={keys["Ctrl+k"][1]}>
                <I.Search />
                Search anything…<kbd>Ctrl K</kbd>
              </button>
              {network !== "LAN staff" && (
                <span className="online">● Offline ready</span>
              )}
              {desk && !demo && (
                <button
                  title="Lock screen"
                  aria-label="Lock screen"
                  onClick={() => {
                    setLocked(true);
                    modal("Unlock", {});
                  }}
                >
                  <I.Lock />
                </button>
              )}
              <button
                title="Keyboard shortcuts"
                aria-label="Keyboard shortcuts"
                onClick={keys.F1[1]}
              >
                <I.Keyboard />
              </button>
              {page !== "Manufacturing" &&
                !(page === "Accounts" && owner) &&
                !(role === "Cashier" && ["Inventory", "Parties"].includes(page)) &&
                !["Banking", "Warehouses", "Migration", "GST"].includes(page) && (
                  <button className="primary" onClick={create}>
                    <I.Plus />
                    {page === "Inventory"
                      ? "New item"
                      : page === "Parties"
                        ? "New party"
                        : page === "Restaurant"
                          ? "New takeaway"
                          : "New " + (map[page]?.[0] || "invoice").toLowerCase()}
                  </button>
                )}
            </header>
            <main key={page}>
              <div className="row title">
                <h1>{page}</h1>
                <span>
                  <I.CalendarDays />
                  {new Date().toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              </div>
              {page === "Migration" ? (
                <Migration
                  db={db}
                  save={save}
                  Table={Table}
                  csv={csv}
                  flash={flash}
                />
              ) : page === "Banking" ? (
                <Banking
                  db={db}
                  apply={(op) => applyFinance({ ...op, type: "bank" })}
                  Form={Form}
                  Table={Table}
                  csv={csv}
                  flash={flash}
                />
              ) : page === "Fulfilment" ? (
                <Fulfilment
                  key={String(dueOnly)}
                  dueOnly={dueOnly}
                  db={db}
                  apply={applyFulfil}
                  receipt={startReceipt}
                  preview={preview}
                  Table={Table}
                  csv={csv}
                />
              ) : page === "Manufacturing" ? (
                <Jobs
                  db={db}
                  apply={applyJob}
                  preview={preview}
                  owner={owner}
                  Table={Table}
                  Form={Form}
                  csv={csv}
                  flash={flash}
                  quick={() => start("Production")}
                  inventory={() => go("Inventory")}
                />
              ) : page === "Procurement" ? (
                <Buying
                  db={db}
                  owner={owner}
                  apply={applyBuying}
                  draft={draftOrder}
                  preview={preview}
                  Table={Table}
                  csv={csv}
                />
              ) : page === "Rewards" ? (
                <Rewards
                  db={db}
                  apply={applyReward}
                  Table={Table}
                  Form={Form}
                  csv={csv}
                  preview={preview}
                />
              ) : page === "Drawer" ? (
                <Drawer
                  db={db}
                  user={username || "Demo"}
                  owner={owner}
                  apply={applyShift}
                  Table={Table}
                  csv={csv}
                  back={() => go(pos)}
                />
              ) : page === "Warehouses" ? (
                <Warehouses
                  db={db}
                  Form={Form}
                  Table={Table}
                  csv={csv}
                  apply={(a, after) => {
                    try {
                      save(distribute(db, a), "Distribution", after, a);
                    } catch (e) {
                      flash(e);
                    }
                  }}
                />
              ) : ["Accounts", "GST"].includes(page) ? (
                <Accounts
                  nic={nicControls()}
                  Form={Form}
                  key={page}
                  db={db}
                  gst={page === "GST"}
                  owner={owner}
                  apply={applyFinance}
                  preview={preview}
                  Table={Table}
                  csv={csv}
                  flash={flash}
                />
              ) : page === "Overview" ? (
                overview()
              ) : page === pos ? (
                checkout()
              ) : page === "Inventory" ? (
                catalogue()
              ) : page === "Settings" ? (
                settings()
              ) : page === "Parties" ? (
                <article>
                  {search}
                  <Table
                    heads={["Name", "Type", "Phone", "Balance"]}
                    rows={matchingParties.map((p) => {
                      const bal = partyBalances.get(p.id) || 0;
                      return [
                        p.name,
                        p.type || "—",
                        p.phone || "—",
                        bal === 0
                          ? M(0)
                          : M(Math.abs(bal)) + (bal > 0 ? " Dr (Receivable)" : " Cr (Payable)"),
                      ];
                    })}
                    click={(i) => editParty(matchingParties[i])}
                  />
                </article>
              ) : (
                <>
                  {page === "Restaurant" && restaurant()}
                  {reports()}
                </>
              )}
            </main>
          </div>
        </>
      )}
      {popup && (
        <dialog
          onCancel={(e) => {
            e.preventDefault();
            if (db && popup !== "Unlock" && popup !== "Recovery code") B("");
          }}
        >
          <div className="row">
            <h3>
              {popup === "Print preview" && v.sample ? "Print settings" : popup}
            </h3>
            {db && popup !== "Unlock" && popup !== "Recovery code" && (
              <button aria-label="Close dialog" title="Close" onClick={() => B("")}>
                <I.X />
              </button>
            )}
          </div>
          {dialogBody()}
          {msg && (
            <output
              role={msgErr ? "alert" : "status"}
              className={"toast" + (msgErr ? " toastError" : "")}
            >
              <span>{msg}</span>
              <button aria-label="Dismiss notification" onClick={() => H("")}>
                ×
              </button>
            </output>
          )}
        </dialog>
      )}
      {msg && !popup && (
        <output
          role={msgErr ? "alert" : "status"}
          className={"toast" + (msgErr ? " toastError" : "")}
        >
          <span>{msg}</span>
          <button aria-label="Dismiss notification" onClick={() => H("")}>
            ×
          </button>
        </output>
      )}
    </div>
  );
}
createRoot($("#root")).render(<App />);

function BackupControls({ desk, flash }) {
  const [info, S] = React.useState<any>(),
    [result, V] = React.useState<any>();
  const refresh = (hours?) => desk("schedule", hours).then(S).catch(flash);
  React.useEffect(() => {
    refresh();
  }, []);
  return (
    <article>
      <h3>Scheduled company backups</h3>
      <p>
        While Omega Books is running, keep the latest 14 scheduled copies.
        Missed backups run on startup. Store an additional copy on another
        drive.
      </p>
      {info && (
        <>
          <div className="tabs">
            <select
              aria-label="Backup interval"
              value={info.hours}
              onChange={(e) => refresh(Number(e.target.value))}
            >
              {[
                [0, "Off"],
                [1, "Hourly"],
                [6, "Every 6 hours"],
                [24, "Daily"],
                [168, "Weekly"],
              ].map(([n, t]) => (
                <option key={n} value={n}>
                  {t}
                </option>
              ))}
            </select>
            <button onClick={() => refresh()}>Refresh status</button>
            <button
              onClick={() =>
                desk("backupNow")
                  .then((data) => {
                    S(data);
                    flash("Backup snapshot created");
                  })
                  .catch(flash)
              }
            >
              Back up now
            </button>
            <button onClick={() => desk("openFolder").catch(flash)}>
              Open folder
            </button>
            <button
              onClick={async () => {
                V(null);
                try {
                  V(await desk("verify"));
                } catch (e) {
                  flash(e);
                }
              }}
            >
              Verify backup
            </button>
          </div>
          <p style={{ overflowWrap: "anywhere" }}>{info.folder}</p>
          {info.last > 0 && (
            <p>Last verified copy · {new Date(info.last).toLocaleString()}</p>
          )}
          {info.error && <p role="alert">{info.error}</p>}
        </>
      )}
      {result && (
        <p role="status">
          {result.name} ·{" "}
          {result.checked
            ? "Checksum and structure verified"
            : "Legacy backup · structure checked only"}{" "}
          · {result.documents} documents · {result.items} items ·{" "}
          {result.parties} parties · {result.time}
        </p>
      )}
    </article>
  );
}

function LanHost({ flash, setNetwork }) {
  const [info, update] = state<any>({ ips: [], clients: 0 }),
    [ip, choose] = state(""),
    [pending, setPending] = state(false);
  effect(() => {
    const load = () =>
      desk("lanStatus")
        .then((data) => {
          update(data);
          choose((cur) => cur || data.ips[0] || "");
        })
        .catch(flash);
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);
  async function toggle() {
    setPending(true);
    try {
      const code = info.code
        ? await desk("lanStop")
        : await desk("lanStart", ip);
      update({ ...info, code, clients: code ? info.clients : 0 });
      setNetwork(code ? "LAN host" : "");
    } catch (e) {
      flash(e);
    } finally {
      setPending(false);
    }
  }
  return (
    <section>
      <h3>
        <I.Network size={18} /> LAN access
      </h3>
      <p>
        Share this company with trusted staff on a private network. Keep this
        computer awake and signed in. Signing out disconnects staff.
        {info.code ? ` · Connected staff: ${info.clients ?? 0}` : ""}
      </p>
      {info.code ? (
        <label>
          Private LAN code
          <input
            aria-label="Private LAN code"
            readOnly
            value={info.code}
            onFocus={(e) => e.target.select()}
          />
        </label>
      ) : info.ips.length ? (
        <label>
          Host address
          <select value={ip} onChange={(e) => choose(e.target.value)}>
            {info.ips.map((address) => (
              <option key={address}>{address}</option>
            ))}
          </select>
        </label>
      ) : (
        <p>Connect to a private IPv4 network to start sharing.</p>
      )}
      <div className="tabs">
        <button disabled={pending || (!info.code && !ip)} onClick={toggle}>
          {info.code ? "Stop sharing" : "Start LAN sharing"}
        </button>
        {info.code && (
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(info.code)
                .then(() => flash("LAN code copied"))
                .catch(flash)
            }
          >
            Copy LAN code
          </button>
        )}
      </div>
    </section>
  );
}

function applySales(db, changes) {
  const items = db.items.slice(),
    docs = [],
    sold = new Set();
  let rev = db.rev;
  for (const change of changes) {
    if (change.rev !== ++rev) throw Error("Refresh company before continuing");
    for (const [i, row] of change.items) items[i] = row;
    docs.unshift(change.doc);
    sold.add(change.doc.id);
  }
  return {
    ...db,
    rev,
    items,
    docs: docs.concat(db.docs),
    held: db.held.filter((h) => !sold.has(h.id)),
  };
}
