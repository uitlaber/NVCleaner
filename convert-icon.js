const fs = require('fs');

async function main() {
    let sharp;
    try {
        sharp = require('sharp');
    } catch {
        console.log('sharp не найден. Установите: npm install sharp');
        console.log('Пробую создать ICO напрямую из файла...');

        // Читаем файл как есть и оборачиваем в ICO
        const raw = fs.readFileSync('icon.png');

        // Сначала конвертируем в настоящий PNG через canvas-like подход
        // Если файл JPEG, ICO может принять его, обернём в ICO-контейнер
        createIcoFromBuffer(raw);
        return;
    }

    try {
        console.log('Конвертация icon.png -> icon.ico через sharp...');

        // Конвертация в 256x256 PNG
        const pngBuffer = await sharp('icon.png')
            .resize(256, 256)
            .png()
            .toBuffer();

        console.log(`PNG buffer: ${pngBuffer.length} bytes`);

        createIcoFromBuffer(pngBuffer);
        console.log('icon.ico создан успешно!');
    } catch (err) {
        console.error('Ошибка:', err.message);
    }
}

function createIcoFromBuffer(pngBuffer) {
    // ICO format:
    // Header: 6 bytes (reserved=0, type=1, count=1)
    // Entry:  16 bytes
    // Image data: PNG buffer

    const header = Buffer.alloc(6);
    header.writeUInt16LE(0, 0);  // reserved
    header.writeUInt16LE(1, 2);  // type = ICO
    header.writeUInt16LE(1, 4);  // 1 image

    const entry = Buffer.alloc(16);
    entry.writeUInt8(0, 0);      // width  (0 means 256)
    entry.writeUInt8(0, 1);      // height (0 means 256)
    entry.writeUInt8(0, 2);      // palette size
    entry.writeUInt8(0, 3);      // reserved
    entry.writeUInt16LE(1, 4);   // color planes
    entry.writeUInt16LE(32, 6);  // bits per pixel
    entry.writeUInt32LE(pngBuffer.length, 8);  // data size
    entry.writeUInt32LE(22, 12); // data offset (6 header + 16 entry = 22)

    const ico = Buffer.concat([header, entry, pngBuffer]);
    fs.writeFileSync('icon.ico', ico);
}

main();
