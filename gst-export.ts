import { validDay } from "./finance";
const money = (n) => n / 100;
const day = (s) => s.split("-").reverse().join("-");
const states =
  "|Jammu and Kashmir|Himachal Pradesh|Punjab|Chandigarh|Uttarakhand|Haryana|Delhi|Rajasthan|Uttar Pradesh|Bihar|Sikkim|Arunachal Pradesh|Nagaland|Manipur|Mizoram|Tripura|Meghalaya|Assam|West Bengal|Jharkhand|Odisha|Chhattisgarh|Madhya Pradesh|Gujarat||Dadra and Nagar Haveli and Daman and Diu|Maharashtra||Karnataka|Goa|Lakshadweep|Kerala|Tamil Nadu|Puducherry|Andaman and Nicobar Islands|Telangana|Andhra Pradesh|Ladakh".split(
    "|",
  );
export function stateCode(value) {
  const s = String(value ?? "")
    .trim()
    .toLowerCase()
    .replaceAll("&", "and");
  const n = /^\d{1,2}$/.test(s)
    ? Number(s)
    : states.findIndex((x) => x.toLowerCase() === s);
  if (!states[n])
    throw Error("Enter a valid place of supply (state name or code)");
  return String(n).padStart(2, "0");
}
export function gst(value) {
  const id = String(value || "")
    .trim()
    .toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(id))
    throw Error("Check GSTIN format");
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const checksum = [...id.slice(0, 14)].reduce((total, c, i) => {
    const value = alphabet.indexOf(c) * ((i % 2) + 1);
    return total + Math.floor(value / 36) + (value % 36);
  }, 0);
  if (id[14] !== alphabet[(36 - (checksum % 36)) % 36])
    throw Error("Check GSTIN checksum");
  stateCode(id.slice(0, 2));
  return id;
}
export function uqcCode(value, service = false) {
  if (service) return "OTH";
  const key = String(value || "")
    .trim()
    .toUpperCase();
  const code =
    {
      PC: "PCS",
      PIECE: "PCS",
      PIECES: "PCS",
      KG: "KGS",
      KILO: "KGS",
      KILOS: "KGS",
      G: "GMS",
      GM: "GMS",
      GRAM: "GMS",
      GRAMS: "GMS",
      L: "LTR",
      LITER: "LTR",
      LITERS: "LTR",
      LITRE: "LTR",
      LITRES: "LTR",
      ML: "MLT",
      CM: "CMS",
      M: "MTR",
      METER: "MTR",
      METRE: "MTR",
      NO: "NOS",
      UNIT: "NOS",
      UNITS: "NOS",
      PAIR: "PRS",
      PAIRS: "PRS",
      DOZEN: "DOZ",
      PKT: "PAC",
      PKTS: "PAC",
      PACK: "PAC",
      PACKS: "PAC",
      PACKET: "PAC",
      PACKETS: "PAC",
      BOTTLE: "BTL",
      BOTTLES: "BTL",
      CARTON: "CTN",
      CARTONS: "CTN",
      BOXES: "BOX",
      BAGS: "BAG",
      ROLL: "ROL",
      ROLLS: "ROL",
      TUBE: "TUB",
      TUBES: "TUB",
      TIN: "CAN",
      TINS: "CAN",
    }[key] || key;
  if (
    !"BAG BAL BDL BKL BOU BOX BTL BUN CAN CBM CCM CMS CTN DOZ DRM GGK GMS GRS GYD KGS KLR KME MLT MTR MTS NOS PAC PCS PRS QTL ROL SET SQF SQM SQY TBS TGM THD TON TUB UGS UNT YDS OTH LTR"
      .split(" ")
      .includes(code)
  )
    return "";
  return code;
}
function unit(l) {
  const code = uqcCode(l.unit, l.service);
  if (!code)
    throw Error(
      `Review GST unit '${l.unit || ""}' for ${l.name} (use UQC e.g. PCS, KGS, LTR, NOS, BOX, PAC)`,
    );
  return code;
}
function check(d, zero = false) {
  if (d.settings.tax !== "Regular") throw Error("Regular GST only");
  const seller = gst(d.settings.gst),
    buyer = d.person?.gst?.trim() ? gst(d.person.gst) : "",
    pos = stateCode(d.place);
  if (buyer === seller) throw Error("Seller and buyer GSTIN are identical");
  if ((pos !== seller.slice(0, 2)) !== !!d.inter)
    throw Error("Place of supply conflicts with tax split");
  if (!validDay(d.date) || !/^([a-zA-Z1-9])[a-zA-Z0-9/-]{0,15}$/.test(d.no))
    throw Error("Check document number and date");
  let net = 0,
    tax = 0;
  const lines = d.lines.map((l) => {
    if (!zero && !/^(?:\d{4}|\d{6}|\d{8})$/.test(l.hsn || ""))
      throw Error("Check HSN/SAC for " + l.name);
    if (
      !(
        (zero ? l.rate === 0 && l.tax === 0 : l.rate > 0) &&
        l.rate <= 100 &&
        l.net > 0 &&
        l.qty > 0
      ) ||
      !Number.isSafeInteger(l.tax) ||
      Math.abs((l.net * l.rate) / 100 - l.tax) > 1
    )
      throw Error("Review zero, exempt or inconsistent line · " + l.name);
    const c = d.inter ? 0 : Math.floor((tax + l.tax) / 2) - Math.floor(tax / 2);
    tax += l.tax;
    net += l.net;
    return {
      ...l,
      uqc: zero ? "" : unit(l),
      cgst: c,
      sgst: d.inter ? 0 : l.tax - c,
      igst: d.inter ? l.tax : 0,
    };
  });
  if (
    !lines.length ||
    net !== d.net ||
    tax !== d.tax ||
    net + tax !== d.total ||
    d.igst !== (d.inter ? tax : 0) ||
    d.cgst !== (d.inter ? 0 : Math.floor(tax / 2)) ||
    d.sgst !== (d.inter ? 0 : Math.ceil(tax / 2))
  )
    throw Error("Invoice totals do not reconcile");
  return { seller, buyer, pos, lines };
}
function group(map, key, seed) {
  if (!map.has(key)) map.set(key, seed);
  return map.get(key);
}
function add(target, l, sign = 1) {
  for (const [field, key] of Object.entries({
    txval: "net",
    iamt: "igst",
    camt: "cgst",
    samt: "sgst",
  }))
    target[field] = (target[field] || 0) + sign * l[key];
  target.csamt = 0;
}
function rupees(r) {
  const result = { ...r };
  for (const key of ["txval", "iamt", "camt", "samt", "val"])
    if (key in r) result[key] = money(r[key]);
  return result;
}
export function gstr1(
  db,
  month,
  format = "GST3.2.4",
  classifications = {},
  excludeFlagged = false,
) {
  const sample = format === "GST3.2.4",
    nil = new Map(),
    operators = new Map(),
    descriptions = new Map();
  const issues = [],
    issueDocs: Record<string, string> = {},
    excluded: string[][] = [],
    rows = [],
    b2b = new Map(),
    cdnr = new Map(),
    b2cl = new Map(),
    b2cs = new Map(),
    hsn = new Map(),
    series = new Map();
  const seen = new Set();
  const mergedClass = { ...(db.finance?.gstClassifications || {}), ...classifications };
  const fixes = db.finance?.gstFixes || {};
  let gstin = "",
    fatalIssue = false;
  if (!/^\d{4}-(0[1-9]|1[012])$/.test(month) || (sample && month < "2025-05")) {
    issues.push([
      "Period",
      sample ? "Choose May 2025 or later (or switch to Previous Omega format)" : "Choose a valid month",
    ]);
    fatalIssue = true;
  }
  try {
    gstin = gst(db.settings.gst);
    if (db.settings.tax !== "Regular") throw Error("Regular GST only");
  } catch (e) {
    issues.push(["Company", e.message]);
    fatalIssue = true;
  }
  const docs = db.docs.filter(
    (d) =>
      ["Sale", "Sales return"].includes(d.kind) && d.date.slice(0, 7) === month,
  );
  const originals = new Map<string, any>();
  if (docs.some((d) => d.kind === "Sales return"))
    for (const sale of db.docs)
      if (sale.kind === "Sale") originals.set(sale.no, sale);
  for (const rawDoc of docs) {
    const fix = fixes[rawDoc.id];
    const d = fix
      ? {
          ...rawDoc,
          person:
            fix.gst !== undefined
              ? { ...rawDoc.person, gst: fix.gst }
              : rawDoc.person,
          lines: Array.isArray(fix.lineFixes)
            ? rawDoc.lines.map((l, idx) => {
                const lf = fix.lineFixes.find((x) => x.index === idx);
                return lf
                  ? {
                      ...l,
                      ...(lf.hsn !== undefined ? { hsn: lf.hsn } : {}),
                      ...(lf.unit !== undefined ? { unit: lf.unit } : {}),
                    }
                  : l;
              })
            : rawDoc.lines,
        }
      : rawDoc;
    try {
      const review = sample ? mergedClass[d.id] : undefined;
      const kind = review?.kind || "";
      if (
        kind &&
        !["nil_amt", "expt_amt", "ngsup_amt", "operator"].includes(kind)
      )
        throw Error("Check supply classification");
      const zero = !!kind && kind !== "operator";
      const { seller, buyer, pos, lines } = check(d, zero);
      if (seller !== gstin)
        throw Error("GSTIN differs from current registration");
      if (seen.has(d.no)) throw Error("Duplicate document");
      seen.add(d.no);
      const credit = d.kind === "Sales return",
        sign = credit ? -1 : 1;
      const large = !buyer && d.inter && d.total > 10000000;
      if (credit) {
        const source = originals.get(d.sourceNo);
        if (
          !source ||
          source.date > d.date ||
          source.person?.gst !== d.person?.gst ||
          stateCode(source.place) !== pos
        )
          throw Error("Review original invoice for credit note");
        if (!buyer && source.inter && source.total > 10000000)
          throw Error("B2CL credit note requires CDNUR review");
      }
      if (zero) {
        if (credit) throw Error("Review zero-rate credit separately");
        const sply_ty = (d.inter ? "INTER" : "INTRA") + (buyer ? "B2B" : "B2C");
        const n = group(nil, sply_ty, {
          sply_ty,
          nil_amt: 0,
          expt_amt: 0,
          ngsup_amt: 0,
        });
        n[kind] += d.net;
        group(series, 1, []).push(d.no);
        rows.push([d.no, "NIL · " + kind, pos, 0, 0, d.total]);
        continue;
      }
      if (kind === "operator") {
        const etin = gst(review.etin);
        if (etin === gstin) throw Error("Check operator GSTIN");
        const op = group(operators, etin, {
          etin,
          suppval: 0,
          igst: 0,
          cgst: 0,
          sgst: 0,
          cess: 0,
        });
        op.suppval += sign * d.net;
        for (const key of ["igst", "cgst", "sgst"]) op[key] += sign * d[key];
      }
      const section = buyer
        ? credit
          ? "CDNR"
          : "B2B"
        : large
          ? "B2CL"
          : "B2CS";
      const rates = new Map();
      for (const l of lines) {
        add(group(rates, l.rate, { rt: l.rate }), l);
        const type = buyer ? "hsn_b2b" : "hsn_b2c",
          uqc = l.service ? "NA" : l.uqc;
        const h = group(hsn, [type, l.hsn, l.rate, uqc].join("|"), {
          type,
          hsn_sc: String(l.hsn),
          rt: l.rate,
          uqc,
          qty: 0,
          val: 0,
        });
        if (sample && !descriptions.has(h))
          descriptions.set(h, l.name || String(l.hsn));
        h.qty += l.service ? 0 : sign * Math.round(l.qty * 1000);
        h.val += sign * (l.net + l.tax);
        add(h, l, sign);
        if (section === "B2CS")
          add(
            group(b2cs, pos + "-" + l.rate, {
              sply_ty: d.inter ? "INTER" : "INTRA",
              ...(sample ? { typ: "OE" } : { ty: "OE" }),
              pos,
              rt: l.rate,
            }),
            l,
            sign,
          );
      }
      const itms = [...rates.values()].map((r, i) => ({
        num: i + 1,
        itm_det: rupees(r),
      }));
      if (sample && section === "B2CL")
        for (const item of itms) {
          delete item.itm_det.camt;
          delete item.itm_det.samt;
        }
      const invoice = {
        inum: d.no,
        idt: day(d.date),
        val: money(d.total),
        itms,
      };
      if (section === "B2B")
        group(b2b, buyer, { ctin: buyer, inv: [] }).inv.push({
          ...invoice,
          pos,
          rchrg: "N",
          inv_typ: "R",
        });
      if (section === "CDNR")
        group(cdnr, buyer, { ctin: buyer, nt: [] }).nt.push({
          ntty: "C",
          nt_num: d.no,
          nt_dt: day(d.date),
          val: invoice.val,
          pos,
          rchrg: "N",
          inv_typ: "R",
          itms,
        });
      if (section === "B2CL")
        group(b2cl, pos, { pos, inv: [] }).inv.push(invoice);
      group(series, credit ? 5 : 1, []).push(d.no);
      rows.push([
        d.no,
        section,
        pos,
        sign * d.net,
        sign * d.tax,
        sign * d.total,
      ]);
    } catch (e) {
      issues.push([d.no, e.message]);
      issueDocs[d.no] = d.id;
      if (excludeFlagged) excluded.push([d.no, e.message]);
    }
  }
  const doc_det = [];
  for (const [doc_num, numbers] of series) {
    numbers.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const docs = [];
    for (const n of numbers) {
      const prev = docs.at(-1),
        match = n.match(/^(.*-)(\d+)$/);
      if (
        prev &&
        match &&
        prev.to.startsWith(match[1]) &&
        Number(prev.to.slice(match[1].length)) + 1 === Number(match[2])
      ) {
        prev.to = n;
        prev.totnum++;
        prev.net_issue++;
      } else
        docs.push({
          num: docs.length + 1,
          from: n,
          to: n,
          totnum: 1,
          cancel: 0,
          net_issue: 1,
        });
    }
    doc_det.push({ doc_num, docs });
  }
  const payload: any = {
    gstin,
    fp: month.slice(5) + month.slice(0, 4),
    ...(sample ? { version: "GST3.2.4", hash: "hash" } : {}),
    doc_issue: { doc_det },
    hsn: {},
  };
  if (nil.size)
    payload.nil = {
      inv: [...nil.values()].map(
        ({ sply_ty, expt_amt, nil_amt, ngsup_amt }) => ({
          sply_ty,
          expt_amt: money(expt_amt),
          nil_amt: money(nil_amt),
          ngsup_amt: money(ngsup_amt),
        }),
      ),
    };
  if (operators.size)
    payload.supeco = {
      clttx: [...operators.values()].map(
        ({ etin, suppval, igst, cgst, sgst, cess }) => ({
          etin,
          suppval: money(suppval),
          igst: money(igst),
          cgst: money(cgst),
          sgst: money(sgst),
          cess: money(cess),
        }),
      ),
    };
  for (const type of ["hsn_b2b", "hsn_b2c"]) {
    const list = [...hsn.values()]
      .filter((h) => h.type === type)
      .map((entry, i) => {
        const { type, qty, val, ...h } = entry;
        return {
          ...rupees(h),
          ...(sample ? { desc: descriptions.get(entry) } : { val: money(val) }),
          qty: qty / 1000,
          num: i + 1,
        };
      });
    if (list.length) payload.hsn[type] = list;
  }
  for (const [key, map] of Object.entries({ b2b, cdnr, b2cl, b2cs }))
    if (map.size) payload[key] = [...map.values()].map(rupees);
  if (!docs.length) {
    issues.push([
      "Period",
      "No outward invoices. Nil returns require separate review.",
    ]);
    fatalIssue = true;
  }
  const canExport =
    !fatalIssue && rows.length > 0 && (!issues.length || excludeFlagged);
  return {
    rows,
    issues,
    issueDocs,
    excluded,
    json: canExport ? payload : null,
  };
}

export function supplyJSON(d, v, mode) {
  if (d.kind !== "Sale") throw Error("Select a sales invoice");
  const { seller, buyer, pos, lines } = check(d);
  const text = (s, label, min = 1, max = 100) => {
    const value = String(s || "").trim();
    if (value.length < min || value.length > max)
      throw Error("Check " + label + " (" + min + "–" + max + " characters)");
    return value;
  };
  function party(id, name, address, loc, pin, state) {
    if (!/^[1-9]\d{5}$/.test(pin)) throw Error("Enter six-digit PIN codes");
    return {
      Gstin: id || "URP",
      LglNm: text(name, "legal name", 3),
      Addr1: text(address, "address", 3),
      Loc: text(loc, "city", 3, 50),
      Pin: Number(pin),
      Stcd: state,
    };
  }
  const a = party(
    seller,
    d.settings.name,
    v.fromAddress,
    v.fromCity,
    v.fromPin,
    seller.slice(0, 2),
  );
  const b = party(
    buyer,
    d.person?.name || v.buyerName,
    v.toAddress,
    v.toCity,
    v.toPin,
    buyer ? buyer.slice(0, 2) : pos,
  );
  if (b.Stcd !== pos)
    throw Error(
      "Different billing and shipping states require separate review",
    );
  let transport;
  if (mode !== "E-invoice") {
    if (!lines.some((l) => !l.service)) throw Error("No goods to transport");
    if (!/^\d{1,4}$/.test(v.distance) || Number(v.distance) > 4000)
      throw Error("Check distance in km");
    const vehicle = String(v.vehicle || "")
      .toUpperCase()
      .replace(/[ -]/g, "");
    if (!/^[A-Z0-9]{4,15}$/.test(vehicle)) throw Error("Check vehicle number");
    transport = {
      TransMode: "1",
      Distance: Number(v.distance),
      VehNo: vehicle,
      VehType: v.vehicleType === "O" ? "O" : "R",
    };
  }
  if (mode === "E-way bill") {
    if (lines.some((l) => String(l.hsn).startsWith("0")))
      throw Error("Review leading zero HSN in the transport utility");
    if (d.settings.irn && buyer)
      throw Error("Use the IRP workflow for this invoice");
    if (lines.some((l) => l.service))
      throw Error("Separate goods and services for transport review");
    return {
      version: "1.0.0621",
      billLists: [
        {
          userGstin: seller,
          supplyType: "O",
          subSupplyType: "1",
          docType: "INV",
          docNo: d.no,
          docDate: day(d.date).replaceAll("-", "/"),
          transactionType: 1,
          fromGstin: seller,
          fromTrdName: a.LglNm,
          fromAddr1: a.Addr1,
          fromPlace: a.Loc,
          fromPincode: a.Pin,
          fromStateCode: +a.Stcd,
          actualFromStateCode: +a.Stcd,
          toGstin: b.Gstin,
          toTrdName: b.LglNm,
          toAddr1: b.Addr1,
          toPlace: b.Loc,
          toPincode: b.Pin,
          toStateCode: +b.Stcd,
          actualToStateCode: +b.Stcd,
          totalValue: money(d.net),
          cgstValue: money(d.cgst),
          sgstValue: money(d.sgst),
          igstValue: money(d.igst),
          cessValue: 0,
          cessNonAdvolValue: 0,
          otherValue: 0,
          totInvValue: money(d.total),
          transMode: 1,
          transDistance: String(transport.Distance),
          vehicleNo: transport.VehNo,
          vehicleType: transport.VehType,
          itemList: lines.map((l) => ({
            productName: l.name,
            productDesc: l.name,
            hsnCode: +l.hsn,
            quantity: l.qty,
            qtyUnit: l.uqc,
            taxableAmount: money(l.net),
            cgstRate: d.inter ? 0 : l.rate / 2,
            sgstRate: d.inter ? 0 : l.rate / 2,
            igstRate: d.inter ? l.rate : 0,
            cessRate: 0,
            cessNonAdvol: 0,
          })),
        },
      ],
    };
  }
  if (!buyer) throw Error("A registered B2B buyer is required");
  const ItemList = lines.map((l, i) => {
    const gross = d.settings.inclusive ? l.net : l.net + l.part;
    return {
      SlNo: String(i + 1),
      PrdDesc: l.name,
      IsServc: l.service ? "Y" : "N",
      HsnCd: String(l.hsn),
      Qty: l.qty,
      Unit: l.uqc,
      UnitPrice: +(money(gross) / l.qty).toFixed(3),
      TotAmt: money(gross),
      Discount: money(gross - l.net),
      AssAmt: money(l.net),
      GstRt: l.rate,
      IgstAmt: money(l.igst),
      CgstAmt: money(l.cgst),
      SgstAmt: money(l.sgst),
      TotItemVal: money(l.net + l.tax),
    };
  });
  return [
    {
      Version: "1.1",
      TranDtls: { TaxSch: "GST", SupTyp: "B2B", RegRev: "N", IgstOnIntra: "N" },
      DocDtls: { Typ: "INV", No: d.no, Dt: day(d.date).replaceAll("-", "/") },
      SellerDtls: a,
      BuyerDtls: { ...b, Pos: pos },
      ItemList,
      ValDtls: {
        AssVal: money(d.net),
        CgstVal: money(d.cgst),
        SgstVal: money(d.sgst),
        IgstVal: money(d.igst),
        TotInvVal: money(d.total),
      },
      ...(transport ? { EwbDtls: transport } : {}),
    },
  ];
}
