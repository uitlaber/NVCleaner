# NVCleaner

> Утилита для очистки остаточных файлов драйверов NVIDIA на Windows

![Screenshot](screenshot.png)

---

## Возможности

- 🔍 Сканирование системы на наличие файлов NVIDIA-драйверов
- 🗑️ Безопасное удаление остаточных файлов и папок
- 📊 Отображение освобождённого места на диске
- 🛡️ Требует прав администратора для корректной работы

## Требования

- Windows 10 / 11
- Node.js 18+
- Права администратора

## Установка и запуск

```bash
# Установить зависимости
npm install

# Запустить в режиме разработки
npm start

# Собрать установщик (.exe)
npm run build

# Собрать portable-версию
npm run build:portable
```

## Технологии

- [Electron](https://www.electronjs.org/) v33
- [electron-builder](https://www.electron.build/)

## Лицензия

MIT
