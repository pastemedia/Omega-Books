const tls = require("node:tls"),
  net = require("node:net"),
  os = require("node:os"),
  crypto = require("node:crypto");
const port = 43821;
function local(ip) {
  return (
    net.isIPv4(ip) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
  );
}
const interfaces = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => !i.internal && local(i.address))
    .map((i) => i.address);
const pin = (raw) =>
  crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32);
function receive(socket, limit, onMessage) {
  let buffer = "";
  socket.setEncoding("utf8");
  socket.on("data", (chunk) => {
    buffer += chunk;
    if (buffer.length > (typeof limit === "function" ? limit() : limit))
      return socket.destroy();
    const end = chunk.indexOf("\n");
    if (end < 0) return;
    if (end !== chunk.length - 1) return socket.destroy();
    try {
      const msg = JSON.parse(buffer);
      buffer = "";
      onMessage(msg);
    } catch {
      socket.destroy();
    }
  });
}
async function host(ip, authenticate, execute) {
  if (!interfaces().includes(ip))
    throw Error("Choose a private network adapter");
  const keys = require("./certificate.cjs")();
  const secret = crypto.randomBytes(12).toString("hex");
  const code =
    ip + "/" + pin(new crypto.X509Certificate(keys.cert).raw) + "/" + secret;
  const sockets = new Set(),
    failures = new Map();
  let stopped = false;
  const server = tls.createServer(
    { ...keys, minVersion: "TLSv1.3", handshakeTimeout: 5000 },
    (socket) => {
      socket.on("error", () => {});
      const addr = socket.remoteAddress;
      if (stopped || !local(addr)) return socket.destroy();
      socket.setTimeout(15000, () => socket.destroy());
      let session,
        busy = false;
      receive(
        socket,
        () => (session ? 64 * 1024 * 1024 : 4096),
        (msg) => {
          if (stopped || busy || !Array.isArray(msg)) return socket.destroy();
          busy = true;
          try {
            if (!session) {
              const now = Date.now();
              const attempts = (failures.get(addr) || []).filter(
                (t) => now - t < 60000,
              );
              if (attempts.length >= 5)
                throw Error("Too many attempts. Wait one minute.");
              failures.set(addr, [...attempts, now]);
              const [name, password, token] = msg;
              if (token !== secret) throw Error("Invalid host code");
              if (
                typeof name !== "string" ||
                typeof password !== "string" ||
                password.length > 1024
              )
                throw Error("Invalid credentials");
              session = authenticate(name, password);
              failures.delete(addr);
              socket.setTimeout(45000);
              socket.write(
                JSON.stringify({ value: execute(session, "initial") }) + "\n",
              );
            } else {
              const [method, a, b, c] = msg;
              if (method === "initial") throw Error("Invalid request");
              socket.write(
                JSON.stringify({ value: execute(session, method, a, b, c) }) +
                  "\n",
              );
            }
          } catch (e) {
            const reply = JSON.stringify({ error: e.message }) + "\n";
            if (!session || e.code === "REVOKED") socket.end(reply);
            else socket.write(reply);
          } finally {
            busy = false;
          }
        },
      );
    },
  );
  server.maxConnections = 32;
  server.on("connection", (s) => {
    sockets.add(s);
    s.on("close", () => sockets.delete(s));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, ip, resolve);
  });
  function stop() {
    stopped = true;
    server.close();
    for (const s of sockets) s.destroy();
  }
  server.on("error", stop);
  return { code, stop, clients: () => sockets.size };
}
async function connect(code, name, password) {
  const [ip, key, token, ...extra] = String(code).trim().split("/");
  if (
    !local(ip) ||
    extra.length ||
    !token ||
    !key ||
    !/^[a-f0-9]{32}$/i.test(key)
  )
    throw Error("Copy the full LAN code from the host");
  // Authenticate the ephemeral host certificate before sending credentials.
  const socket = tls.connect({
    host: ip,
    port,
    minVersion: "TLSv1.3",
    rejectUnauthorized: false,
  });
  const lost = Error(
    "LAN disconnected. Reconnect and check history before retrying a sale.",
  );
  let pending,
    queue = Promise.resolve();
  socket.setTimeout(10000, () => socket.destroy());
  socket.on("error", () => socket.destroy());
  socket.on("close", () => pending?.reject(lost));
  receive(socket, 256 * 1024 * 1024, (msg) => {
    if (!pending) return socket.destroy();
    const { resolve, reject } = pending;
    pending = null;
    socket.setTimeout(0);
    if (msg.error) reject(Error(msg.error));
    else resolve(msg.value);
  });
  function call(...args) {
    const result = queue.then(
      () =>
        new Promise((resolve, reject) => {
          if (socket.destroyed) return reject(lost);
          pending = { resolve, reject };
          socket.setTimeout(30000);
          socket.write(JSON.stringify(args) + "\n");
        }),
    );
    queue = result.catch(() => {});
    return result;
  }
  try {
    await new Promise((resolve, reject) => {
      socket.once("secureConnect", resolve);
      socket.once("close", () =>
        reject(Error("Cannot reach host. Check LAN address and firewall.")),
      );
    });
    if (pin(socket.getPeerCertificate().raw) !== key.toLowerCase())
      throw Error("Host code changed. Verify it on the host.");
    const initial = await call(name, password, token);
    return { initial, call, close: () => socket.destroy() };
  } catch (e) {
    socket.destroy();
    throw e;
  }
}
module.exports = { interfaces, host, connect };
