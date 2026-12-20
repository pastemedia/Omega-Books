export function nextNumber(rows, prefix, width = 4) {
  let last = 0;
  for (const { no } of rows) {
    if (typeof no !== "string" || !no.startsWith(prefix)) continue;
    const suffix = no.slice(prefix.length);
    if (/^\d+$/.test(suffix)) last = Math.max(last, Number(suffix));
  }
  if (!Number.isSafeInteger(last + 1))
    throw Error("Document number out of range");
  return prefix + String(last + 1).padStart(width, "0");
}
