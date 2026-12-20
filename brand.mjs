import * as R from "resedit";
import fs from "node:fs";
const dir = process.argv[2];
const exe = R.NtExecutable.from(fs.readFileSync(dir + "/electron.exe"), {
  ignoreCert: true,
});
const res = R.NtExecutableResource.from(exe);
for (let g of R.Resource.IconGroupEntry.fromEntries(res.entries))
  R.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    g.id,
    g.lang,
    R.Data.IconFile.from(fs.readFileSync("omega.ico")).icons.map((i) => i.data),
  );
for (let vi of R.Resource.VersionInfo.fromEntries(res.entries)) {
  vi.setFileVersion(1, 0, 0, 0, 1033);
  vi.setProductVersion(1, 0, 0, 0, 1033);
  vi.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      ProductName: "Omega Books",
      CompanyName: "Omega Books",
      InternalName: "Omega Books",
      OriginalFilename: "Omega Books.exe",
      FileDescription: "Omega Books offline billing",
    },
  );
  vi.outputToResourceEntries(res.entries);
}
res.outputResource(exe);
fs.writeFileSync(dir + "/Omega Books.exe", Buffer.from(exe.generate()));
