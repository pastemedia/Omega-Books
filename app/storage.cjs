const fs = require("node:fs"),
  path = require("node:path");
module.exports = function storage(root) {
  const target = fs
    .readFileSync(path.join(root, "omega-data-path.txt"), "utf16le")
    .replace(/^\uFEFF/, "");
  if (!path.isAbsolute(target)) throw Error("Missing or invalid data folder");
  const dir = fs.realpathSync(target),
    program = fs.realpathSync(root);
  const nested = (parent, child) => {
    const r = path.relative(parent, child);
    return (
      !r ||
      (!r.startsWith(".." + path.sep) && r !== ".." && !path.isAbsolute(r))
    );
  };
  if (nested(program, dir) || nested(dir, program))
    throw Error("Use separate program and data directories");
  fs.accessSync(dir, fs.constants.R_OK | fs.constants.W_OK);
  return dir;
};
