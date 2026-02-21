const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nvCleaner', {
    scanNvidia: () => ipcRenderer.invoke('scan-nvidia'),
    deleteCategory: (categoryId) =>
        ipcRenderer.invoke('delete-category', categoryId),
    deleteItems: (paths) => ipcRenderer.invoke('delete-items', paths),
    openPath: (path) => ipcRenderer.invoke('open-path', path),
    confirmDelete: (message) => ipcRenderer.invoke('confirm-delete', message),
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
    maximizeWindow: () => ipcRenderer.invoke('maximize-window'),
    closeWindow: () => ipcRenderer.invoke('close-window'),
});
