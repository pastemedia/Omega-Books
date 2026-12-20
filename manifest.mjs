import fs from "node:fs";
import path from "node:path";
const commands = [];
function add(dir, prefix) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["electron.exe", "default_app.asar"].includes(entry.name)) continue;
    const target = prefix + "\\" + entry.name;
    if (entry.isDirectory()) add(path.join(dir, entry.name), target);
    else commands.push('Delete "' + target + '"');
  }
  if (prefix !== "$INSTDIR") commands.push('RMDir "' + prefix + '"');
}
add("app", "$INSTDIR\\resources\\app");
add(process.argv[2], "$INSTDIR");
fs.writeFileSync("installed-files.nsh", commands.join("\n") + "\n");
