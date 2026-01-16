import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

let mainWindow: BrowserWindow | null = null;
let notesFolder: string = '';

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 400,
    minHeight: 300,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#fafafa',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../src/renderer/index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Get or set notes folder
function getNotesFolder(): string {
  const configPath = path.join(app.getPath('userData'), 'config.json');

  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    if (config.notesFolder && fs.existsSync(config.notesFolder)) {
      return config.notesFolder;
    }
  }

  // Default to documents folder
  const defaultFolder = path.join(app.getPath('documents'), 'ScratchNotes');
  if (!fs.existsSync(defaultFolder)) {
    fs.mkdirSync(defaultFolder, { recursive: true });
  }

  saveNotesFolder(defaultFolder);
  return defaultFolder;
}

function saveNotesFolder(folder: string) {
  const configPath = path.join(app.getPath('userData'), 'config.json');
  fs.writeFileSync(configPath, JSON.stringify({ notesFolder: folder }));
}

// IPC Handlers
ipcMain.handle('get-notes-folder', () => {
  notesFolder = getNotesFolder();
  return notesFolder;
});

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openDirectory', 'createDirectory']
  });

  if (!result.canceled && result.filePaths.length > 0) {
    notesFolder = result.filePaths[0];
    saveNotesFolder(notesFolder);
    return notesFolder;
  }
  return null;
});

ipcMain.handle('get-notes-list', () => {
  if (!notesFolder) {
    notesFolder = getNotesFolder();
  }

  if (!fs.existsSync(notesFolder)) {
    return [];
  }

  const files = fs.readdirSync(notesFolder)
    .filter(file => file.endsWith('.md'))
    .map(file => {
      const filePath = path.join(notesFolder, file);
      const stats = fs.statSync(filePath);
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n');
      const title = lines[0]?.replace(/^#\s*/, '') || file.replace('.md', '');
      const preview = lines.slice(1).join(' ').trim().substring(0, 100);

      return {
        filename: file,
        title,
        preview,
        modified: stats.mtime.getTime()
      };
    })
    .sort((a, b) => b.modified - a.modified);

  return files;
});

ipcMain.handle('read-note', (_, filename: string) => {
  const filePath = path.join(notesFolder, filename);
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, 'utf-8');
  }
  return null;
});

ipcMain.handle('save-note', (_, filename: string, content: string) => {
  const filePath = path.join(notesFolder, filename);
  fs.writeFileSync(filePath, content, 'utf-8');
  return true;
});

ipcMain.handle('create-note', () => {
  const timestamp = Date.now();
  const filename = `note-${timestamp}.md`;
  const filePath = path.join(notesFolder, filename);
  fs.writeFileSync(filePath, '# Untitled\n\n', 'utf-8');
  return filename;
});

ipcMain.handle('delete-note', (_, filename: string) => {
  const filePath = path.join(notesFolder, filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return true;
  }
  return false;
});

ipcMain.handle('rename-note', (_, oldFilename: string, newTitle: string) => {
  // Sanitize filename
  const sanitized = newTitle
    .replace(/[<>:"/\\|?*]/g, '')
    .trim()
    .substring(0, 100) || 'untitled';

  const newFilename = `${sanitized}.md`;
  const oldPath = path.join(notesFolder, oldFilename);
  const newPath = path.join(notesFolder, newFilename);

  if (oldFilename === newFilename) {
    return oldFilename;
  }

  if (fs.existsSync(newPath)) {
    // Add timestamp to make unique
    const uniqueFilename = `${sanitized}-${Date.now()}.md`;
    const uniquePath = path.join(notesFolder, uniqueFilename);
    fs.renameSync(oldPath, uniquePath);
    return uniqueFilename;
  }

  fs.renameSync(oldPath, newPath);
  return newFilename;
});

app.whenReady().then(() => {
  notesFolder = getNotesFolder();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Window controls
ipcMain.handle('window-minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window-maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});

ipcMain.handle('window-close', () => {
  mainWindow?.close();
});
