const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desk", (method, ...args) =>
  ipcRenderer.invoke("desk", method, ...args),
);
