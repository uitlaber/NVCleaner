// ============================================================
// NVCleaner — Renderer Process
// ============================================================

(function () {
    const nvCleaner = window.nvCleaner;

    // Элементы
    const heroSection = document.getElementById('hero-section');
    const scanningSection = document.getElementById('scanning-section');
    const resultsSection = document.getElementById('results-section');
    const doneSection = document.getElementById('done-section');
    const scanningPath = document.getElementById('scanning-path');
    const categoriesGrid = document.getElementById('categories-grid');
    const totalSizeEl = document.getElementById('total-size');
    const totalCategoriesEl = document.getElementById('total-categories');
    const selectedSizeEl = document.getElementById('selected-size');
    const btnScan = document.getElementById('btn-scan');
    const btnRescan = document.getElementById('btn-rescan');
    const btnClean = document.getElementById('btn-clean');
    const btnScanAgain = document.getElementById('btn-scan-again');
    const btnMinimize = document.getElementById('btn-minimize');
    const btnMaximize = document.getElementById('btn-maximize');
    const btnClose = document.getElementById('btn-close');
    const doneMessage = document.getElementById('done-message');

    let scanResults = [];
    let selectedCategories = new Set();

    // ============================================================
    // Управление окном
    // ============================================================

    btnMinimize.addEventListener('click', () => nvCleaner.minimizeWindow());
    btnMaximize.addEventListener('click', () => nvCleaner.maximizeWindow());
    btnClose.addEventListener('click', () => nvCleaner.closeWindow());

    // ============================================================
    // Переключение секций
    // ============================================================

    function showSection(sectionId) {
        [heroSection, scanningSection, resultsSection, doneSection].forEach((s) => {
            s.classList.add('hidden');
        });
        document.getElementById(sectionId).classList.remove('hidden');
    }

    // ============================================================
    // Сканирование
    // ============================================================

    async function startScan() {
        showSection('scanning-section');
        selectedCategories.clear();

        // Анимация путей
        const paths = [
            'C:\\NVIDIA',
            'C:\\ProgramData\\NVIDIA Corporation\\Downloader',
            'C:\\Program Files\\NVIDIA Corporation\\Installer2',
            'C:\\ProgramData\\NVIDIA Corporation\\NetService',
            '%TEMP%\\NVIDIA*',
            'C:\\ProgramData\\NVIDIA Corporation\\NV_Cache',
        ];

        let pathIndex = 0;
        const pathInterval = setInterval(() => {
            scanningPath.textContent = paths[pathIndex % paths.length];
            pathIndex++;
        }, 600);

        try {
            scanResults = await nvCleaner.scanNvidia();
            clearInterval(pathInterval);
            renderResults();
            showSection('results-section');
        } catch (err) {
            clearInterval(pathInterval);
            console.error('Ошибка сканирования:', err);
            showSection('hero-section');
        }
    }

    btnScan.addEventListener('click', startScan);
    btnRescan.addEventListener('click', startScan);
    btnScanAgain.addEventListener('click', startScan);

    // ============================================================
    // Рендер результатов
    // ============================================================

    function renderResults() {
        categoriesGrid.innerHTML = '';

        let totalSize = 0;
        let categoriesWithData = 0;

        scanResults.forEach((cat, index) => {
            if (cat.exists && cat.size > 0) {
                totalSize += cat.size;
                categoriesWithData++;
            }

            const card = document.createElement('div');
            card.className = `category-card${cat.size === 0 || !cat.exists ? ' empty' : ''}`;
            card.style.animationDelay = `${index * 0.08}s`;

            const hasSubItems = cat.subFolders && cat.subFolders.length > 0;

            card.innerHTML = `
      <div class="card-header">
        <div class="card-title-row">
          <span class="card-icon">${cat.icon}</span>
          <span class="card-title">${cat.name}</span>
        </div>
        ${cat.exists && cat.size > 0
                    ? `<div class="card-checkbox">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M3 7l3 3 5-6" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>`
                    : ''
                }
      </div>
      <p class="card-description">${cat.description}</p>
      <div class="card-path" title="${cat.path}" data-path="${cat.path}">
        ${cat.path}
      </div>
      <div class="card-stats">
        ${cat.exists && cat.size > 0
                    ? `<span class="card-size">${cat.sizeFormatted}</span>`
                    : `<span class="card-size empty-size">${!cat.exists ? 'Не найдено' : 'Пусто'}</span>`
                }
        <div style="display:flex;align-items:center;gap:8px;">
          ${cat.exists && cat.itemCount > 0
                    ? `<span class="card-items">${cat.itemCount} элем.</span>`
                    : ''
                }
          <span class="card-risk ${cat.risk}">
            ${cat.risk === 'safe' ? '✓ Безопасно' : '⚠ Умеренно'}
          </span>
        </div>
      </div>
      ${hasSubItems
                    ? `
        <div class="card-subitems">
          ${cat.subFolders
                        .map(
                            (sub) => `
            <div class="subitem">
              <span class="subitem-name" title="${sub.name}">${sub.name}</span>
              <span class="subitem-size">${sub.sizeFormatted}</span>
            </div>
          `
                        )
                        .join('')}
        </div>
        <button class="card-expand-btn">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M3 4.5l3 3 3-3"/>
          </svg>
          <span>Подробнее</span>
        </button>
      `
                    : ''
                }
    `;

            // Клик — выделение
            if (cat.exists && cat.size > 0) {
                card.addEventListener('click', (e) => {
                    // Не обрабатываем клики по expand-кнопке и path
                    if (
                        e.target.closest('.card-expand-btn') ||
                        e.target.closest('.card-path')
                    ) {
                        return;
                    }

                    card.classList.toggle('selected');
                    if (card.classList.contains('selected')) {
                        selectedCategories.add(cat.id);
                    } else {
                        selectedCategories.delete(cat.id);
                    }
                    updateSelectedSize();
                });
            }

            // Клик по пути — открыть папку
            const pathEl = card.querySelector('.card-path');
            if (pathEl) {
                pathEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    nvCleaner.openPath(cat.path);
                });
            }

            // Кнопка expand
            const expandBtn = card.querySelector('.card-expand-btn');
            if (expandBtn) {
                expandBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    card.classList.toggle('expanded');
                    const span = expandBtn.querySelector('span');
                    if (span) {
                        span.textContent = card.classList.contains('expanded')
                            ? 'Скрыть'
                            : 'Подробнее';
                    }
                });
            }

            categoriesGrid.appendChild(card);
        });

        totalSizeEl.textContent = formatSize(totalSize);
        totalCategoriesEl.textContent = categoriesWithData.toString();
        updateSelectedSize();
    }

    function updateSelectedSize() {
        let selectedSize = 0;
        for (const catId of selectedCategories) {
            const cat = scanResults.find((c) => c.id === catId);
            if (cat) selectedSize += cat.size;
        }
        selectedSizeEl.textContent = formatSize(selectedSize);
        btnClean.disabled = selectedCategories.size === 0;
    }

    // ============================================================
    // Очистка
    // ============================================================

    btnClean.addEventListener('click', async () => {
        if (selectedCategories.size === 0) return;

        // Формируем сообщение подтверждения
        let totalCleanSize = 0;
        const categoryNames = [];
        for (const catId of selectedCategories) {
            const cat = scanResults.find((c) => c.id === catId);
            if (cat) {
                totalCleanSize += cat.size;
                categoryNames.push(`• ${cat.name} (${cat.sizeFormatted})`);
            }
        }

        const message = `Будут удалены:\n${categoryNames.join('\n')}\n\nОбщий размер: ${formatSize(totalCleanSize)}`;
        const confirmed = await nvCleaner.confirmDelete(message);

        if (!confirmed) return;

        // Удаляем
        let freedSpace = 0;
        let errors = [];
        let needsAdmin = false;

        for (const catId of selectedCategories) {
            const cat = scanResults.find((c) => c.id === catId);
            if (!cat) continue;

            const result = await nvCleaner.deleteCategory(catId);
            if (result.success) {
                freedSpace += cat.size;
            } else {
                if (result.needsAdmin) needsAdmin = true;
                errors.push(`${cat.name}: ${result.error}`);
            }
        }

        if (needsAdmin) {
            // Предлагаем перезапуск от администратора
            const restart = await nvCleaner.confirmDelete(
                'Некоторые файлы не удалось удалить из-за ограничений прав доступа.\n\n' +
                'Запустите NVCleaner от имени администратора:\n' +
                'ПКМ → «Запуск от имени администратора»'
            );
        } else if (errors.length > 0) {
            console.warn('Ошибки при удалении:', errors);
        }

        doneMessage.textContent = `Освобождено ${formatSize(freedSpace)}${errors.length > 0 ? ` (не удалось: ${errors.length})` : ''}`;
        showSection('done-section');
    });

    // ============================================================
    // Утилиты
    // ============================================================

    function formatSize(bytes) {
        if (bytes === 0) return '0 Б';
        const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + units[i];
    }

})();
