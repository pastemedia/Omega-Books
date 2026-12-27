const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desk", (method, ...args) =>
  ipcRenderer.invoke("desk", method, ...args),
);
contextBridge.exposeInMainWorld("onDisplayClosed", (cb) => {
  const fn = () => cb();
  ipcRenderer.on("displayClosed", fn);
  return () => ipcRenderer.removeListener("displayClosed", fn);
});
