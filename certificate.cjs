const forge = require("node-forge/lib/pki");
const crypto = require("node:crypto");
module.exports = function () {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const cert = forge.createCertificate();
  cert.publicKey = forge.publicKeyFromPem(publicKey);
  cert.serialNumber = "01" + crypto.randomBytes(16).toString("hex");
  cert.validity.notBefore = new Date(Date.now() - 60000);
  cert.validity.notAfter = new Date(Date.now() + 86400000);
  const name = [{ name: "commonName", value: "Omega Books LAN" }];
  cert.setSubject(name);
  cert.setIssuer(name);
  cert.sign(
    forge.privateKeyFromPem(privateKey),
    require("node-forge/lib/sha256").create(),
  );
  return { cert: forge.certificateToPem(cert), key: privateKey };
};
