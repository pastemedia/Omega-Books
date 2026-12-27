import React, { useLayoutEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  money as M,
  paise,
  sum,
  cash,
  rupeeWords,
  printPapers,
  printOptions,
  printThemes,
  blank,
  calculate,
} from "./model";
import { Printer, Download, RotateCcw, Save } from "lucide-react";
import "./printing.css";

export function sample(s, kind = "Sale") {
  const x = {
    ...blank(kind),
    lines: [
      {
        name: "Studio headphones",
        sku: "AU-12",
        hsn: "8518",
        qty: 2,
        price: 245000,
        rate: 18,
        unit: "pcs",
        batch: "A1",
      },
      {
        name: "USB-C adapter",
        sku: "CB-08",
        hsn: "8504",
        qty: 1,
        price: 55000,
        rate: 18,
        unit: "pcs",
      },
      {
        name: "Setup & installation",
        sku: "SV-02",
        hsn: "9987",
        qty: 1,
        price: 75000,
        rate: 18,
        unit: "job",
      },
    ],
    discount: kind === "KOT" ? 0 : 200,
  };
  if (cash.includes(kind)) {
    x.lines = [];
    x.discount = 0;
    x.amount = 1250;
  }
  return {
    ...x,
    ...calculate(x, s),
    no: "SAMPLE-001",
    settings: s,
    time: Date.now(),
    paid: cash.includes(kind) ? 125000 : 0,
    change: 0,
    method: cash.includes(kind) ? "Cash" : "Credit",
    sample: true,
    person: { name: "Sample customer", address: "Imphal, Manipur" },
  };
}
const mm = 96 / 25.4;
export function dimensions(p) {
  const thermal = p.paper.endsWith("mm"),
    wide = p.paper.includes("landscape"),
    a4 = p.paper.startsWith("A4");
  const width = thermal
    ? parseInt(p.paper)
    : wide
      ? a4
        ? 297
        : 210
      : a4
        ? 210
        : 148;
  const height = thermal ? 0 : wide ? (a4 ? 210 : 148) : a4 ? 297 : 210;
  return { thermal, width, height };
}
function Mini({ name, color }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 62 74" width="45" height="54">
      <rect
        x="1"
        y="1"
        width="60"
        height="72"
        rx="4"
        fill="#fff"
        stroke="#c3ccdb"
      />
      <rect
        x="7"
        y="8"
        width={name === "Modern" ? 48 : 22}
        height={name === "Modern" ? 8 : 4}
        fill={color}
      />
      <path stroke="#adb6c8" strokeWidth="2" d="M7 20H26 M38 20H54 M7 25H21" />
      <rect
        x="7"
        y="31"
        width="48"
        height="5"
        fill={name === "Premium" ? "#aa8047" : color}
      />
      {Array.from({ length: name === "Compact" ? 8 : 4 }, (_, i) => (
        <path
          key={i}
          stroke="#c1cbdc"
          d={"M7 " + (40 + i * (name === "Compact" ? 2 : 4)) + "h48"}
        />
      ))}
      {name === "Classic GST" && (
        <path stroke="#b7c0d0" d="M7 31v21M30 31v21M42 31v21M55 31v21" />
      )}
      <path stroke={color} strokeWidth="3" d="M37 61h18" />
    </svg>
  );
}
export function Designer({
  v,
  set,
  settings,
  printers,
  owner,
  save,
  print,
  children,
  Form,
  Picture,
  kindList,
  changeKind,
  balance,
}: any) {
  const p = v.design,
    k = v.kind === "KOT",
    roll = dimensions(p).thermal;
  const [zoom, Z] = useState("Fit");
  const draft = v.layoutDraft || {},
    papers = draft[v.kind] || {};
  const edit = (patch) => {
    const design = { ...p, ...patch };
    set({
      ...v,
      design,
      layoutDraft: { ...draft, [v.kind]: { ...papers, [p.paper]: design } },
    });
  };
  const pending = Object.values(draft).reduce(
    (n: number, sizes) => n + Object.keys(sizes).length,
    0,
  ) as number;
  const layoutFor = (paper) =>
    papers[paper] || printOptions(settings, v.kind, paper);

  const active = printOptions(settings, v.kind, p.paper);
  const fields = [
    ["font", "Typeface", ["Inter", "Serif", "Mono"]],
    [
      "fontSize",
      "Text size · px",
      Array.from({ length: roll ? 5 : 8 }, (_, i) =>
        String(i + (roll ? 9 : 10)),
      ),
    ],
    [
      "margin",
      "Margins · mm",
      roll
        ? ["1", "2", "3", "4", "5"]
        : ["5", "7", "8", "9", "10", "12", "15", "18", "20"],
    ],
    ["color", "Accent", "color"],
    ["spacing", "Row spacing", ["Standard", "Tight", "Airy"]],
    ["monochrome", "Black & white", "checkbox"],
  ];
  const show = [
    ["logo", "Logo"],
    ["unit", "Unit"],
    ...(!k
      ? [
          ["serial", "Item number"],
          ["hsn", "HSN / SAC"],
          ["sku", "SKU"],
          ["batch", "Batch"],
          ["expiry", "Expiry"],
          ["taxRate", "GST rate"],
          ["itemDiscount", "Discount"],
          ["taxable", "Taxable value"],
          ["taxAmount", "Tax amount"],
          ["words", "Amount in words"],
          ["bank", "Bank details"],
          ["qr", "UPI QR"],
          ["signature", "Signature"],
          ["terms", "Footer"],
        ]
      : []),
  ];
  return (
    <div className="studio">
      <section className="tools">
        <h3>{v.sample ? "Invoice designer" : v.no}</h3>
        <small>
          {owner
            ? (pending ? pending + " edited layouts · " : "") +
              "Save all edits and use this paper by default for " +
              v.kind +
              "."
            : "Changes apply to this preview only."}
        </small>
        {v.sample && (
          <Form
            v={v}
            set={(n) => changeKind(n.kind)}
            fields={[["kind", "Document", kindList]]}
          />
        )}
        <Form
          v={p}
          set={(n) =>
            n.paper !== p.paper
              ? set({ ...v, design: layoutFor(n.paper) })
              : edit(n)
          }
          fields={[
            ["paper", "Paper", printPapers],
            [
              "template",
              "Template",
              k ? ["Kitchen ticket"] : printThemes,
              { disabled: k },
            ],
          ]}
        />
        {!k && (
          <div className="themes">
            {printThemes.map((name) => (
              <button
                key={name}
                aria-pressed={p.template === name}
                onClick={() => edit({ template: name })}
              >
                <Mini name={name} color={p.color} />
                {name}
              </button>
            ))}
          </div>
        )}
        <details open>
          <summary>Typography & spacing</summary>
          <Form v={p} set={edit} fields={fields} />
        </details>
        <details>
          <summary>Layout & labels</summary>
          <Form
            v={p}
            set={edit}
            fields={[
              [
                "header",
                "Header layout",
                ["Template", "Centered", ...(roll ? [] : ["Reversed"])],
              ],
              ["logoSize", "Logo size", ["Small", "Medium", "Large"]],
              ...(!roll
                ? [
                    [
                      "gridStyle",
                      "Table rules",
                      ["Template", "Grid", "Striped", "Plain"],
                    ],
                    ["itemLabel", "Item heading", "text", { maxLength: 18 }],
                    ["qtyLabel", "Quantity heading", "text", { maxLength: 10 }],
                    ...(!k
                      ? [
                          [
                            "columnOrder",
                            "Column order",
                            ["Standard", "Quantity first", "Tax before rate"],
                          ],
                        ]
                      : []),
                  ]
                : []),
              ...(!k
                ? [
                    ["contact", "Show contact", "checkbox"],
                    ["message", "Closing message", "text", { maxLength: 160 }],
                  ]
                : []),
            ]}
          />
          <label>
            Copy style from
            <select
              aria-label="Copy style from"
              value=""
              onChange={(e) => {
                if (!e.target.value) return;
                const {
                  template,
                  color,
                  font,
                  logoSize,
                  spacing,
                  monochrome,
                  gridStyle,
                  header,
                } = layoutFor(e.target.value);
                edit({
                  template,
                  color,
                  font,
                  logoSize,
                  spacing,
                  monochrome,
                  gridStyle,
                  header: roll && header === "Reversed" ? "Centered" : header,
                });
              }}
            >
              <option value="">Choose paper…</option>
              {printPapers
                .filter((n) => n !== p.paper)
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
          </label>
        </details>
        <details>
          <summary>Columns & sections</summary>
          <p>On narrow pages, extra fields move below the item name.</p>
          <Form
            v={p}
            set={edit}
            fields={show.map(([a, b]) => [a, b, "checkbox"])}
          />
        </details>
        {v.sample && !k && (
          <details>
            <summary>Company branding</summary>
            {["logo", "signature"].map((key) => (
              <div key={key} className="brandUpload">
                <Picture
                  v={v.settings}
                  k={key}
                  set={(n) => set({ ...v, settings: n })}
                />
                {v.settings[key] && (
                  <button
                    onClick={() =>
                      set({ ...v, settings: { ...v.settings, [key]: "" } })
                    }
                  >
                    Remove {key}
                  </button>
                )}
              </div>
            ))}
            <Form
              v={v.settings}
              set={(n) => set({ ...v, settings: n })}
              fields={[
                ["tagline", "Business tagline", "text", { maxLength: 90 }],
                [
                  "printContact",
                  "Phone, email or website",
                  "text",
                  { maxLength: 150 },
                ],
                ["terms", "Footer text"],
                ["bank", "Bank details"],
                ["upi", "UPI ID"],
              ]}
            />
          </details>
        )}
        <details>
          <summary>Printer & copies</summary>
          <Form
            v={p}
            set={edit}
            fields={[
              [
                "device",
                "Printer",
                [
                  ["", "Company default"],
                  ["?", "Ask each time"],
                  ...printers.map((n) => [n, n]),
                ],
              ],
              ["copies", "Print copies", ["1", "2", "3", "4", "5"]],
              ...(!k
                ? [
                    [
                      "copy",
                      "Copy label",
                      [
                        "Unlabelled",
                        "Original for recipient",
                        "Duplicate for transporter",
                        "Triplicate for supplier",
                        "Customer copy",
                        "Office copy",
                      ],
                    ],
                  ]
                : []),
            ]}
          />
          <p>
            Copies apply to physical printing. PDF exports one labelled
            document.
          </p>
        </details>
        <div className="tabs">{children}</div>
        <button
          className="reset"
          onClick={() => {
            const nextPapers = Object.fromEntries(
              Object.entries(papers).filter(([name]) => name !== p.paper),
            );
            const nextDraft = { ...draft };
            if (Object.keys(nextPapers).length) nextDraft[v.kind] = nextPapers;
            else delete nextDraft[v.kind];
            set({
              ...v,
              design: active,
              layoutDraft: nextDraft,
            });
          }}
        >
          <RotateCcw />
          Revert layout
        </button>
      </section>
      <div className="paperStage">
        <section className="bar">
          <b>
            {v.sample ? "Sample · " : ""}
            {p.paper} · {p.template}
            {Object.keys(draft).length > 0 && (
              <small style={{ color: "var(--accent)", marginLeft: 8 }}>
                Unsaved changes
              </small>
            )}
          </b>
          <select
            aria-label="Preview zoom"
            value={zoom}
            onChange={(e) => Z(e.target.value)}
          >
            {["Fit", "75%", "100%", "125%", "150%"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          {owner && (
            <button onClick={save}>
              <Save />
              Save defaults
            </button>
          )}
          <button onClick={() => print(true)}>
            <Download />
            PDF
          </button>
          <button className="primary" onClick={() => print(false)}>
            <Printer />
            Print · Ctrl P
          </button>
        </section>
        <div
          className="canvas"
          style={
            {
              "--previewZoom":
                zoom === "Fit" ? undefined : parseInt(zoom) / 100,
            } as React.CSSProperties
          }
        >
          <Invoice d={v} balance={balance} />
        </div>
      </div>
    </div>
  );
}
function Invoice({ d, balance }) {
  const s = d.settings,
    p = d.design,
    k = d.kind === "KOT",
    { width, height, thermal: roll } = dimensions(p);
  const ref = useRef<HTMLDivElement>(null);
  const [length, setLength] = useState(180);
  const margin = Number(p.margin);
  const available = width - 2 * margin;
  useLayoutEffect(() => {
    const node = ref.current;
    const update = () => {
      if (roll) setLength(Math.ceil(node.scrollHeight / mm + 3));
      const stage = node.parentElement;
      stage.style.setProperty(
        "--fit",
        String(Math.min(1, (stage.clientWidth - 48) / (width * mm))),
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(node);
    observer.observe(node.parentElement);
    update();
    return () => observer.disconnect();
  }, [width, margin, roll]);
  const title = k
    ? "Kitchen ticket"
    : d.kind !== "Sale"
      ? d.kind
      : s.tax === "Composition"
        ? "Bill of supply"
        : s.tax === "Regular" && s.gst
          ? "Tax invoice"
          : "Invoice";
  const extraCount = [
    p.hsn,
    p.taxRate,
    p.taxAmount,
    p.taxable,
    p.itemDiscount,
    p.serial,
  ].filter(Boolean).length;
  const stacked =
    !roll && !k && (available * mm) / +p.fontSize < (4 + extraCount) * 6.3;
  const meta = (l) =>
    [
      stacked && p.hsn && l.hsn && "HSN / SAC " + l.hsn,
      stacked && p.taxRate && "GST " + l.rate + "%",
      stacked && p.itemDiscount && "Disc. " + M(l.part),
      stacked && p.taxable && "Taxable " + M(l.net),
      stacked && p.taxAmount && "Tax " + M(l.tax),
      p.sku && l.sku,
      l.serials && "S/N " + l.serials,
      p.batch && l.batch && "Batch " + l.batch,
      p.expiry && l.expiry && "Exp " + l.expiry,
    ]
      .filter(Boolean)
      .join(" · ");
  const cols: any[] = [
    ...(!k && p.serial ? [["#", (_, i) => i + 1]] : []),
    [
      "Item",
      (l) => (
        <>
          <b>
            {k && l.cancel ? "CANCEL · " : ""}
            {l.name}
          </b>
          <small>{k ? l.instruction : meta(l)}</small>
        </>
      ),
    ],
    ...(!k && p.hsn ? [["HSN / SAC", (l) => l.hsn]] : []),
    ["Qty", (l) => l.qty + (p.unit && l.unit ? " " + l.unit : "")],
    ...(!k
      ? [
          ["Rate", (l) => M(l.price)],
          ...(p.itemDiscount ? [["Disc.", (l) => M(l.part)]] : []),
          ...(p.taxable ? [["Taxable", (l) => M(l.net)]] : []),
          ...(p.taxRate ? [["GST", (l) => l.rate + "%"]] : []),
          ...(p.taxAmount ? [["Tax", (l) => M(l.tax)]] : []),
          ["Amount", (l) => M(l.net + l.tax)],
        ]
      : []),
  ];
  if (stacked) {
    const keep = ["#", "Item", "Qty", "Rate", "Amount"];
    for (let i = cols.length - 1; i >= 0; i--)
      if (!keep.includes(cols[i][0])) cols.splice(i, 1);
  }
  if (!k && p.columnOrder === "Quantity first") {
    const index = cols.findIndex(([name]) => name === "Qty");
    cols.splice(p.serial ? 1 : 0, 0, ...cols.splice(index, 1));
  } else if (!k && p.columnOrder === "Tax before rate") {
    const tax = cols.filter(([name]) => ["GST", "Tax"].includes(name));
    for (const col of tax) cols.splice(cols.indexOf(col), 1);
    cols.splice(
      cols.findIndex(([name]) => name === "Rate"),
      0,
      ...tax,
    );
  }
  const dense = stacked || available < cols.length * 21;
  const color = /^#[\da-f]{6}$/i.test(p.color) ? p.color : "#1764c0";
  const font =
    p.font === "Mono"
      ? "Consolas,monospace"
      : p.font === "Serif" || p.template === "Premium"
        ? "Georgia,serif"
        : "'Inter Variable','Segoe UI',sans-serif";
  const billable = [
    "Gift issue",
    "Sale",
    "Purchase",
    "Sales return",
    "Purchase return",
    ...cash,
  ].includes(d.kind);
  return (
    <div
      ref={ref}
      data-header={p.header}
      data-logo={p.logoSize}
      data-spacing={p.spacing}
      data-grid={p.gridStyle}
      data-mono={!!p.monochrome}
      className={
        "invoice " +
        p.template.split(" ")[0] +
        (roll ? " roll" : "") +
        (dense ? " narrow" : "") +
        (stacked ? " stacked" : "") +
        (p.paper === "A5 landscape" ? " shortPage" : "")
      }
      style={
        {
          "--inkPrint": color,
          "--paperMargin": margin + "mm",
          "--paperHeight": height + "mm",
          width: available + "mm",
          fontSize: +p.fontSize + "px",
          fontFamily: font,
        } as React.CSSProperties
      }
    >
      <style>
        {"@page{ size:" +
          width +
          "mm " +
          (roll ? Math.min(3000, length) : height) +
          "mm; margin:" +
          margin +
          "mm }"}
      </style>
      {d.sample && <div className="copy">Sample · For layout review only</div>}
      {p.copy !== "Unlabelled" && !k && <div className="copy">{p.copy}</div>}
      <div className="headBill">
        <div className="seller">
          {p.logo && s.logo && <img alt="" src={s.logo} />}
          <div>
            <h2>{s.name}</h2>
            {!k && (
              <>
                {s.tagline && <b className="tagline">{s.tagline}</b>}
                {s.address} {s.state}
                {p.contact && s.printContact && <small>{s.printContact}</small>}
                {s.gst && <small>GSTIN {s.gst}</small>}
              </>
            )}
          </div>
        </div>
        <div>
          <h2>{d.giftId ? "Gift voucher" : title}</h2>
          {d.approvalStatus && <p>Order status · {d.approvalStatus}</p>}
          {d.giftId && (
            <>
              <h2>{d.giftId}</h2>
              <p>
                Original value {M(d.total)} ·{" "}
                {d.expiry ? "Expires " + d.expiry : "No expiry"}
              </p>
            </>
          )}
          <b>{d.no}</b>
          <small>
            {d.date} {k && new Date(d.time).toLocaleTimeString("en-IN")}
          </small>
        </div>
      </div>
      <div className="recipient">
        <div>
          <small>
            {d.jobId
              ? "Production · " + d.warehouseName
              : k
                ? "Order"
                : d.kind.startsWith("Purchase") || d.kind === "Goods receipt"
                  ? "Supplier"
                  : "Party"}
          </small>
          <b>{d.jobName || d.person?.name || "Walk-in"}</b> {d.person?.address}{" "}
          {d.person?.gst}
        </div>
        <b>
          {d.table} {d.guests ? " · " + d.guests + " guests" : ""}
        </b>
      </div>
      {d.promised && <p>Promised delivery · {d.promised}</p>}
      {d.dueDate && <p>Payment due · {d.dueDate}</p>}
      {d.orderNo && (
        <p>
          Sales order · {d.orderNo}
          {d.invoiceId ? " · Delivery record only" : ""}
        </p>
      )}
      {!k && (d.place || d.vendorRef || d.sourceNo) && (
        <small>
          {[
            d.place && "Place of supply " + d.place,
            d.vendorRef && "Supplier ref " + d.vendorRef,
            d.sourceNo &&
              (d.advanceId
                ? "Receipt "
                : d.salesOrderId
                  ? d.invoiceId
                    ? "Invoice "
                    : "Delivery challan "
                  : d.kind === "Goods receipt"
                    ? "Purchase order "
                    : d.receiptId
                      ? "Goods receipt "
                      : "Original invoice ") + d.sourceNo,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      )}
      {roll
        ? d.lines.map((l, i) => (
            <div className="receipt" key={i}>
              <b>
                {k && l.cancel ? "CANCEL · " : ""}
                {!k && p.serial ? i + 1 + ". " : ""}
                {l.name}
              </b>
              <small>
                {k
                  ? l.instruction
                  : [meta(l), p.hsn && l.hsn, p.taxRate && l.rate + "%"]
                      .filter(Boolean)
                      .join(" · ")}
              </small>
              <div className="row">
                <span>
                  {l.qty} {p.unit && l.unit} {!k && "× " + M(l.price)}
                </span>
                {!k && <b>{M(l.net + l.tax)}</b>}
              </div>
              {!k && (
                <small>
                  {[
                    p.itemDiscount && "Disc. " + M(l.part),
                    p.taxable && "Taxable " + M(l.net),
                    p.taxAmount && "Tax " + M(l.tax),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              )}
            </div>
          ))
        : d.lines.length > 0 && (
            <table className="billGrid">
              <thead>
                <tr>
                  {cols.map(([name]) => (
                    <th
                      className={name === "Item" ? "itemName" : ""}
                      key={name}
                    >
                      {(name === "Item" && p.itemLabel?.trim()) ||
                        (name === "Qty" && p.qtyLabel?.trim()) ||
                        name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.lines.map((l, i) => (
                  <tr key={i}>
                    {cols.map(([name, fn]) => (
                      <td
                        className={name === "Item" ? "itemName" : ""}
                        key={name}
                      >
                        {fn(l, i)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      {!k && (
        <>
          <div className="summaryBill">
            <div>
              {p.words && (
                <p>
                  <small>Amount in words</small>
                  <b>{rupeeWords(d.total)}</b>
                </p>
              )}
              {billable && (() => {
                const primaryPaid =
                  d.paid - paise(d.second || 0) - (d.reward?.gift || 0);
                const parts = [
                  primaryPaid > 0 || (!d.reward?.gift && !(d.second > 0))
                    ? d.method + " " + M(primaryPaid)
                    : "",
                  d.reward?.gift
                    ? "Gift voucher " +
                      M(d.reward.gift) +
                      " · Voucher balance " +
                      M(d.reward.remaining)
                    : "",
                  d.second > 0
                    ? (d.secondary || "UPI") + " " + M(paise(d.second))
                    : "",
                ].filter(Boolean);
                return (
                  <p>
                    {parts.join(" + ")}
                    {d.reward && (
                      <>
                        <br />
                        Points earned {d.reward.earned} · Used {d.reward.used}
                        {d.reward.coupon && " · Coupon " + d.reward.coupon}
                      </>
                    )}
                    {balance !== d.total - d.paid &&
                      " · Later payments / advances " +
                        M(d.total - d.paid - balance)}
                    {d.change > 0 && " · Change " + M(d.change)}
                  </p>
                );
              })()}
            </div>
            <div>
              {d.lines.length > 0 && (
                <div className="row">
                  Subtotal<b>{M(d.subtotal)}</b>
                </div>
              )}
              {d.discount > 0 && (
                <div className="row">
                  Discount<b>−{M(paise(d.discount))}</b>
                </div>
              )}
              {d.tax > 0 && (
                <>
                  <div className="row">
                    Taxable<b>{M(d.net)}</b>
                  </div>
                  {(d.inter ? ["IGST"] : ["CGST", "SGST"]).map((n) => (
                    <div key={n} className="row">
                      {n}
                      <b>{M(d[n.toLowerCase()])}</b>
                    </div>
                  ))}
                </>
              )}
              <div className="grand row">
                Total <b>{M(d.total)}</b>
              </div>
              {billable && d.kind !== "Gift issue" && (
                <div className="row">
                  Due <b>{M(balance)}</b>
                </div>
              )}
            </div>
          </div>
          {d.allocations?.map((a) => (
            <p key={a.id}>
              {a.no} · {M(a.amount)}
            </p>
          ))}
          {["Receipt", "Supplier payment"].includes(d.kind) &&
            sum(d.allocations || [], (a) => a.amount) < d.total && (
              <p>
                On account{" "}
                {M(d.total - sum(d.allocations || [], (a) => a.amount))}
              </p>
            )}
          {d.jobId && <p>Operator · {d.operator}</p>}
          {d.kind === "Production" &&
            d.lines
              .flatMap((l) => l.inputs || [])
              .map((a, i) => (
                <p key={i}>
                  {a.name} · {a.used} {a.unit} · {M(a.cost)}
                </p>
              ))}
          {d.expenseCategory && <p>{d.expenseCategory}</p>}
          <div className="endBill">
            {p.bank && s.bank && (
              <div>
                <small>Bank details</small>
                {s.bank}
              </div>
            )}
            {p.qr && s.upi && d.kind === "Sale" && balance > 0 && (
              <div>
                <QRCodeSVG
                  size={86}
                  marginSize={4}
                  value={
                    d.sample
                      ? "OMEGA BOOKS LAYOUT SAMPLE"
                      : "upi://pay?pa=" +
                        encodeURIComponent(s.upi) +
                        "&pn=" +
                        encodeURIComponent(s.name) +
                        "&cu=INR&am=" +
                        (balance / 100).toFixed(2)
                  }
                />
                <small>
                  {d.sample ? "Sample QR" : "Pay " + M(balance) + " via UPI"}
                </small>
              </div>
            )}
            {p.signature && s.signature && (
              <div>
                <img alt="" src={s.signature} />
                <small>Authorised signature</small>
              </div>
            )}
          </div>
        </>
      )}
      {d.kind === "Goods receipt" && (
        <p>
          Received by {d.receivedBy} · Goods receipt only. Supplier invoice
          pending at receipt.
        </p>
      )}
      {d.kind === "Sale" && d.nicResult?.nic && (
        <div style={{ breakInside: "avoid", marginBlock: "1em" }}>
          {d.nicResult.irn && <small>IRN · {d.nicResult.irn}</small>}
          {d.nicResult.ack && (
            <small>
              Acknowledgement · {d.nicResult.ack} · {d.nicResult.ackDate}
            </small>
          )}
          {d.nicResult.eway && (
            <small>
              E-way bill · {d.nicResult.eway} {d.nicResult.validTill}
            </small>
          )}
          {d.nicResult.signedQR && (
            <QRCodeSVG
              value={d.nicResult.signedQR}
              level="L"
              marginSize={4}
              size={roll ? 150 : 200}
            />
          )}
        </div>
      )}
      {d.note && <p>{d.note}</p>}
      {!k && p.message && <div className="closingMessage">{p.message}</div>}
      {!d.jobId && !k && p.terms && s.terms && (
        <div className="footerBill">{s.terms}</div>
      )}
    </div>
  );
}
