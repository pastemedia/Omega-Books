import React, { useState } from "react";
import {
  rewardBalance,
  couponUses,
  giftBalance,
  paise,
  money as M,
  date,
} from "./model";
import { Download, Gift } from "lucide-react";
export function Rewards({ db, apply, Table, Form, csv, preview }) {
  const [tab, T] = useState("Members"),
    [q, Q] = useState("");
  const { members = [], coupons = [] } = db.rewards || {};
  const defaults = {
    code: "",
    amount: "",
    min: 0,
    limit: 1,
    percent: false,
    expiry: "",
    method: "Cash",
  };
  const member = (party) => {
    const m = members.find((m) => m.party === party);
    return {
      party,
      rate: (m?.rate || 0) / 100,
      step: (m?.step ?? 10000) / 100,
      active: m?.active ?? true,
    };
  };
  const [v, V] = useState<any>({
    ...defaults,
    ...member(db.parties[0]?.id || ""),
  });
  const mem = tab === "Members",
    gift = tab === "Gift vouchers",
    coupon = tab === "Coupons";
  const heads = mem
    ? ["Customer", "Discount", "Spend per point", "Points", "Status"]
    : gift
      ? ["Reference", "Code", "Issued", "Method", "Value", "Balance", "Expiry"]
      : coupon
        ? ["Coupon", "Discount", "Minimum", "Uses", "Expiry", "Status"]
        : [
            "Date",
            "Bill",
            "Customer",
            "Member saving",
            "Coupon",
            "Coupon saving",
            "Earned",
            "Used",
            "Voucher",
            "Applied",
          ];
  const name = (id) => db.parties.find((p) => p.id === id)?.name || "Walk-in";
  const rows = mem
    ? members.map((m) => [
        name(m.party),
        m.rate / 100 + "%",
        M(m.step),
        rewardBalance(db, m.party),
        m.active ? "Active" : "Paused",
      ])
    : gift
      ? db.docs
          .filter((d) => d.kind === "Gift issue")
          .map((d) => [
            d.no,
            d.giftId,
            d.date,
            d.method,
            M(d.total),
            M(giftBalance(db, d.giftId)),
            d.expiry || "—",
          ])
      : coupon
        ? coupons.map((c) => {
            const n = couponUses(db, c.code);
            return [
              c.code,
              c.percent ? c.amount / 100 + "%" : M(c.amount),
              M(c.min),
              n + " / " + c.limit,
              c.expiry || "—",
              c.disabled
                ? "Disabled"
                : c.expiry && c.expiry < date()
                  ? "Expired"
                  : n >= c.limit
                    ? "Used up"
                    : "Active",
            ];
          })
        : db.docs
            .filter((d) => d.reward)
            .map((d) => [
              d.date,
              d.no,
              d.person?.name || "Walk-in",
              M(d.reward.membership),
              d.reward.coupon,
              M(d.reward.saving),
              d.reward.earned,
              d.reward.used,
              d.reward.giftCode,
              M(d.reward.gift),
            ]);
  const visible = rows
    .map((row, j) => ({ row, j }))
    .filter((r) => r.row.join(" ").toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="finance till">
      <div className="tabs">
        {["Members", "Coupons", "Gift vouchers", "Activity"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => {
              T(t);
              Q("");
              V({ ...defaults, ...member(db.parties[0]?.id || "") });
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab !== "Activity" && (
        <article>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                gift &&
                !(paise(v.amount) > 0)
              )
                return;
              if (
                gift &&
                !confirm(
                  "Confirm receipt of " +
                    M(paise(v.amount)) +
                    " by " +
                    v.method +
                    " and issue " +
                    v.code +
                    "?",
                )
              )
                return;
              const ok = await apply(
                mem
                  ? {
                      type: "member",
                      party: v.party,
                      rate: paise(v.rate),
                      step: paise(v.step),
                      active: v.active,
                    }
                  : {
                      ...v,
                      type: gift ? "gift" : "coupon",
                      amount: paise(v.amount),
                      min: paise(v.min),
                    },
              );
              if (ok && !mem) V({ ...v, ...defaults });
            }}
          >
            <h3>
              {mem
                ? "Membership terms"
                : gift
                  ? "Issue prepaid voucher"
                  : "Create coupon"}
            </h3>
            {gift && (
              <button
                type="button"
                onClick={() =>
                  V({
                    ...v,
                    code: crypto
                      .randomUUID()
                      .replaceAll("-", "")
                      .slice(0, 16)
                      .toUpperCase(),
                  })
                }
              >
                Generate code
              </button>
            )}
            <Form
              v={v}
              set={(n) =>
                V(n.party !== v.party ? { ...n, ...member(n.party) } : n)
              }
              fields={
                mem
                  ? [
                      [
                        "party",
                        "Customer",
                        db.parties
                          .filter((p) => p.type !== "Supplier")
                          .map((p) => [p.id, p.name]),
                      ],
                      [
                        "rate",
                        "Member discount (%)",
                        "number",
                        { min: 0, max: 100, step: 0.01 },
                      ],
                      [
                        "step",
                        "Spend per point (₹)",
                        "number",
                        { min: 1, step: 0.01 },
                      ],
                      ["active", "Active membership", "checkbox"],
                    ]
                  : [
                      [
                        "code",
                        gift ? "Voucher code" : "Coupon code",
                        "text",
                        { required: true, maxLength: 32 },
                      ],
                      [
                        "amount",
                        v.percent ? "Percentage" : "Value (₹)",
                        "number",
                        {
                          required: true,
                          min: 0.01,
                          ...(v.percent ? { max: 100 } : {}),
                          step: 0.01,
                        },
                      ],
                      ["expiry", "Expiry (optional)", "date", { min: date() }],
                      ...(gift
                        ? [
                            [
                              "method",
                              "Payment received",
                              ["Cash", "UPI", "Card", "Bank"],
                            ],
                          ]
                        : [
                            [
                              "min",
                              "Minimum spend (₹)",
                              "number",
                              { min: 0, step: 0.01 },
                            ],
                            [
                              "limit",
                              "Maximum uses",
                              "number",
                              { min: 1, step: 1 },
                            ],
                            ["percent", "Percentage discount", "checkbox"],
                          ]),
                    ]
              }
            />
            <p>
              {mem
                ? "Points accrue on net sales before tax. Each redeemed point saves ₹1. Link returns to their original invoice to reverse points."
                : gift
                  ? "Use a unique code. Collect payment first. Select a saved voucher below to print it."
                  : "The minimum applies after manual and membership discounts. One coupon per sale."}
            </p>
            <button className="primary" id="submit" disabled={mem && !v.party}>
              <Gift />
              {mem ? "Save membership" : gift ? "Issue voucher" : "Save coupon"}
            </button>
          </form>
        </article>
      )}
      <article>
        <div className="row controls">
          <h3>{tab}</h3>
          <input
            placeholder="Search records"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <button
            onClick={() =>
              csv([heads, ...visible.map((v) => v.row)], "Rewards-" + tab)
            }
          >
            <Download /> Export CSV
          </button>
        </div>
        <Table
          heads={coupon ? [...heads, "Action"] : heads}
          rows={visible.map(({ row }) =>
            coupon
              ? [
                  ...row,
                  row[5] === "Active" && (
                    <button
                      onClick={() =>
                        confirm("Disable " + row[0] + "?") &&
                        apply({ type: "disable", code: row[0] })
                      }
                    >
                      Disable
                    </button>
                  ),
                ]
              : row,
          )}
          click={
            coupon
              ? undefined
              : (j) => {
                  const r = visible[j];
                  if (mem) V({ ...v, ...member(members[r.j].party) });
                  else
                    preview(db.docs.find((d) => d.no === r.row[gift ? 0 : 1]));
                }
          }
        />
      </article>
    </div>
  );
}
export function Offers({ db, x, X, calc }) {
  const m = db.rewards?.members?.find((m) => m.party === x.party && m.active);
  const r = calc.reward;
  return (
    <details className="offers">
      <summary>
        <Gift size={16} /> Rewards & vouchers{" "}
        {m ? " · " + rewardBalance(db, x.party) + " points" : ""}
        {r && " · Saved " + M(r.membership + r.saving + r.used * 100)}
        {r?.gift > 0 && " · Voucher " + M(r.gift)}
      </summary>
      <div className="form">
        {m && (
          <label>
            Redeem points
            <input
              type="number"
              min="0"
              step="1"
              value={x.points ?? ""}
              onChange={(e) =>
                X({
                  ...x,
                  points: e.target.value === "" ? "" : +e.target.value,
                })
              }
            />
          </label>
        )}
        <label>
          Coupon code
          <input
            value={x.coupon || ""}
            onChange={(e) => X({ ...x, coupon: e.target.value })}
          />
        </label>
        <label>
          Voucher code
          <input
            value={x.giftCode || ""}
            onChange={(e) =>
              X({ ...x, giftCode: e.target.value, paid: "", second: 0 })
            }
          />
        </label>
      </div>
      {calc.error && (x.coupon || x.giftCode || +x.points > 0) && (
        <small className="outStock" role="alert">{calc.error}</small>
      )}
      {r && (
        <p>
          Member {M(r.membership)} · Coupon {M(r.saving)} · Points{" "}
          {M(r.used * 100)} · Earn {r.earned} points{" "}
          {r.gift > 0 && " · Voucher balance after sale " + M(r.remaining)}
        </p>
      )}
    </details>
  );
}
