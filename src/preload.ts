import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  getNotesFolder: () => ipcRenderer.invoke('get-notes-folder'),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  getNotesList: () => ipcRenderer.invoke('get-notes-list'),
  readNote: (filename: string) => ipcRenderer.invoke('read-note', filename),
  saveNote: (filename: string, content: string) => ipcRenderer.invoke('save-note', filename, content),
  createNote: () => ipcRenderer.invoke('create-note'),
  deleteNote: (filename: string) => ipcRenderer.invoke('delete-note', filename),
  renameNote: (oldFilename: string, newTitle: string) => ipcRenderer.invoke('rename-note', oldFilename, newTitle),
  // Window controls
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close')
});
