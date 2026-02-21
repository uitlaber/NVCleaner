const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 680,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0d0d0d',
    frame: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  mainWindow.loadFile('index.html');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Раскомментировать для отладки:
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

// ============================================================
// Утилиты для работы с файлами
// ============================================================

/**
 * Рекурсивно считает размер директории
 */
function getDirSize(dirPath) {
  let size = 0;
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      try {
        if (entry.isDirectory()) {
          size += getDirSize(fullPath);
        } else {
          const stat = fs.statSync(fullPath);
          size += stat.size;
        }
      } catch {
        // Пропускаем файлы без доступа
      }
    }
  } catch {
    // Нет доступа к папке
  }
  return size;
}

/**
 * Рекурсивно собирает список файлов
 */
function getFilesList(dirPath, filesList = []) {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      try {
        if (entry.isDirectory()) {
          getFilesList(fullPath, filesList);
        } else {
          const stat = fs.statSync(fullPath);
          filesList.push({ path: fullPath, size: stat.size });
        }
      } catch {
        // Пропускаем
      }
    }
  } catch {
    // Нет доступа
  }
  return filesList;
}

/**
 * Подсчитывает количество элементов в папке
 */
function countItems(dirPath) {
  try {
    const entries = fs.readdirSync(dirPath);
    return entries.length;
  } catch {
    return 0;
  }
}

/**
 * Форматирует размер в человеко-читаемый формат
 */
function formatSize(bytes) {
  if (bytes === 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + units[i];
}

// ============================================================
// Определение категорий для сканирования
// ============================================================

function getScanCategories() {
  const tempDir = os.tmpdir();
  const programData = process.env.PROGRAMDATA || 'C:\\ProgramData';
  const programFiles = process.env['PROGRAMFILES'] || 'C:\\Program Files';

  return [
    {
      id: 'nvidia-installer',
      name: 'Распакованные установщики',
      description: 'Файлы, извлечённые при установке драйверов NVIDIA',
      path: 'C:\\NVIDIA',
      icon: '📦',
      risk: 'safe',
    },
    {
      id: 'gfe-downloader',
      name: 'Загрузки GeForce Experience',
      description: 'Кэш загрузок и обновлений GeForce Experience',
      path: path.join(programData, 'NVIDIA Corporation', 'Downloader'),
      icon: '⬇️',
      risk: 'safe',
    },
    {
      id: 'installer2',
      name: 'Файлы Installer2',
      description: 'Старые файлы установщика NVIDIA внутри Program Files',
      path: path.join(programFiles, 'NVIDIA Corporation', 'Installer2'),
      icon: '🗂️',
      risk: 'safe',
    },
    {
      id: 'netservice',
      name: 'NetService файлы',
      description: 'Исполняемые файлы в NetService (обновления)',
      path: path.join(programData, 'NVIDIA Corporation', 'NetService'),
      icon: '🌐',
      risk: 'safe',
    },
    {
      id: 'temp-nvidia',
      name: 'Временные файлы NVIDIA',
      description: 'Временные файлы NVIDIA из папки Temp',
      path: tempDir,
      pattern: 'NVIDIA',
      icon: '🗑️',
      risk: 'safe',
    },
    {
      id: 'dxcache',
      name: 'Кэш шейдеров DirectX',
      description: 'Кэш компилированных шейдеров NVIDIA',
      path: path.join(programData, 'NVIDIA Corporation', 'NV_Cache'),
      icon: '💾',
      risk: 'moderate',
    },
  ];
}

// ============================================================
// IPC Обработчики
// ============================================================

ipcMain.handle('scan-nvidia', async () => {
  const categories = getScanCategories();
  const results = [];

  for (const cat of categories) {
    const exists = fs.existsSync(cat.path);
    let size = 0;
    let itemCount = 0;
    let subFolders = [];

    if (exists) {
      if (cat.pattern) {
        // Для Temp — ищем только папки/файлы с паттерном
        try {
          const entries = fs.readdirSync(cat.path, { withFileTypes: true });
          for (const entry of entries) {
            if (entry.name.toUpperCase().includes(cat.pattern)) {
              const fullPath = path.join(cat.path, entry.name);
              try {
                const entrySize = entry.isDirectory()
                  ? getDirSize(fullPath)
                  : fs.statSync(fullPath).size;
                size += entrySize;
                itemCount++;
                subFolders.push({
                  name: entry.name,
                  size: entrySize,
                  sizeFormatted: formatSize(entrySize),
                  path: fullPath,
                });
              } catch {
                // Пропуск
              }
            }
          }
        } catch {
          // Нет доступа
        }
      } else {
        size = getDirSize(cat.path);
        itemCount = countItems(cat.path);

        // Получаем подпапки первого уровня
        try {
          const entries = fs.readdirSync(cat.path, { withFileTypes: true });
          for (const entry of entries) {
            const fullPath = path.join(cat.path, entry.name);
            try {
              const entrySize = entry.isDirectory()
                ? getDirSize(fullPath)
                : fs.statSync(fullPath).size;
              subFolders.push({
                name: entry.name,
                size: entrySize,
                sizeFormatted: formatSize(entrySize),
                path: fullPath,
                isDir: entry.isDirectory(),
              });
            } catch {
              // Пропуск
            }
          }
        } catch {
          // Нет доступа
        }

        // Сортировка по размеру (от большего к меньшему)
        subFolders.sort((a, b) => b.size - a.size);
      }
    }

    results.push({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      icon: cat.icon,
      risk: cat.risk,
      path: cat.path,
      exists,
      size,
      sizeFormatted: formatSize(size),
      itemCount,
      subFolders: subFolders.slice(0, 20), // Максимум 20 подпапок
    });
  }

  return results;
});

ipcMain.handle('delete-category', async (event, categoryId) => {
  const categories = getScanCategories();
  const cat = categories.find((c) => c.id === categoryId);

  if (!cat) return { success: false, error: 'Категория не найдена' };

  try {
    if (cat.pattern) {
      // Удаляем только элементы с паттерном
      const entries = fs.readdirSync(cat.path, { withFileTypes: true });
      let deleted = 0;
      for (const entry of entries) {
        if (entry.name.toUpperCase().includes(cat.pattern)) {
          const fullPath = path.join(cat.path, entry.name);
          fs.rmSync(fullPath, { recursive: true, force: true });
          deleted++;
        }
      }
      return { success: true, deletedCount: deleted };
    } else if (cat.id === 'installer2') {
      // Для Installer2 — очищаем содержимое, но не саму папку
      const entries = fs.readdirSync(cat.path);
      let deleted = 0;
      for (const entry of entries) {
        const fullPath = path.join(cat.path, entry);
        fs.rmSync(fullPath, { recursive: true, force: true });
        deleted++;
      }
      return { success: true, deletedCount: deleted };
    } else {
      // Удаляем всю папку
      fs.rmSync(cat.path, { recursive: true, force: true });
      return { success: true, deletedCount: 1 };
    }
  } catch (err) {
    return {
      success: false,
      error: err.message,
      needsAdmin: err.code === 'EPERM' || err.code === 'EACCES',
    };
  }
});

ipcMain.handle('delete-items', async (event, paths) => {
  const results = [];
  for (const itemPath of paths) {
    try {
      fs.rmSync(itemPath, { recursive: true, force: true });
      results.push({ path: itemPath, success: true });
    } catch (err) {
      results.push({
        path: itemPath,
        success: false,
        error: err.message,
        needsAdmin: err.code === 'EPERM' || err.code === 'EACCES',
      });
    }
  }
  return results;
});

ipcMain.handle('open-path', async (event, targetPath) => {
  try {
    await shell.openPath(targetPath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('confirm-delete', async (event, message) => {
  const result = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    buttons: ['Отмена', 'Удалить'],
    defaultId: 0,
    cancelId: 0,
    title: 'Подтверждение удаления',
    message: 'Вы уверены?',
    detail: message,
  });
  return result.response === 1;
});

ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

ipcMain.handle('minimize-window', () => {
  mainWindow.minimize();
});

ipcMain.handle('maximize-window', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.handle('close-window', () => {
  mainWindow.close();
});
