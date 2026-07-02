const book = document.querySelector('#book');
const papers = document.querySelectorAll('.paper');

let currentLocation = 1;
let numOfPapers = papers.length;
let maxLocation = numOfPapers + 1;

let isDragging = false;
let isAnimating = false; // Блокировка от резких свайпов
let startX = 0;
let currentPaper = null;
let initialRotation = 0;

// Порог перелистывания (0.5 = 50% экрана)
const dragThreshold = 0.4; 

// --- 1. Функция, которая наводит порядок в слоях ---
function updateAllZIndexes() {
    papers.forEach((paper, index) => {
        const isFlipped = paper.classList.contains('flipped');
        if (isFlipped) {
            // Если страница слева, чем больше индекс, тем она выше
            paper.style.zIndex = index + 1;
        } else {
            // Если страница справа, чем меньше индекс, тем она выше
            paper.style.zIndex = numOfPapers - index;
        }
    });
}

// Расставляем слои при запуске
updateAllZIndexes();

// --- 2. Обработка касания / клика ---
papers.forEach((paper, index) => {
    paper.addEventListener('pointerdown', (e) => {
        // Защита от багов: не даем трогать, пока летит другая страница
        if (isAnimating) return;

        const isFlipped = paper.classList.contains('flipped');

        // ВАЖНО: Разрешаем брать ТОЛЬКО самую верхнюю страницу стопки!
        // Если это не верхняя страница, игнорируем клик.
        if (!isFlipped && index !== currentLocation - 1) return;
        if (isFlipped && index !== currentLocation - 2) return;

        isDragging = true;
        startX = e.clientX;
        currentPaper = paper;

        currentPaper.style.transition = 'none'; // Отключаем плавность на время перетягивания
        initialRotation = isFlipped ? -180 : 0;
        
        // Поднимаем ту страницу, которую тянем, над абсолютно всеми остальными
        currentPaper.style.zIndex = 100; 
    });
});

// --- 3. Движение пальцем / мышью ---
document.addEventListener('pointermove', (e) => {
    if (!isDragging || !currentPaper) return;

    let deltaX = e.clientX - startX;
    let pageWidth = currentPaper.offsetWidth;
    const isFlipped = currentPaper.classList.contains('flipped');

    let rotationDelta = (deltaX / pageWidth) * 180;
    let newRotation = initialRotation + rotationDelta;

    // Не даем вывернуть страницу за физические пределы
    if (!isFlipped && newRotation > 0) newRotation = 0;
    if (!isFlipped && newRotation < -180) newRotation = -180;
    if (isFlipped && newRotation < -180) newRotation = -180;
    if (isFlipped && newRotation > 0) newRotation = 0;

    currentPaper.style.transform = `rotateY(${newRotation}deg)`;
});

// --- 4. Отпускание страницы ---
document.addEventListener('pointerup', (e) => {
    if (!isDragging || !currentPaper) return;
    
    isDragging = false;
    isAnimating = true; // Блокируем новые клики, пока идет анимация

    // Возвращаем плавность (время анимации 0.5s)
    currentPaper.style.transition = 'transform 0.5s cubic-bezier(0.645, 0.045, 0.355, 1)';

    let deltaX = e.clientX - startX;
    let pageWidth = currentPaper.offsetWidth;
    let dragPercentage = Math.abs(deltaX / pageWidth);

    const isFlipped = currentPaper.classList.contains('flipped');

    // Проверяем: был ли это полноценный свайп или просто короткий клик
    let isClick = dragPercentage < 0.02;
    let shouldFlipForward = !isFlipped && ((deltaX < 0 && dragPercentage > dragThreshold) || isClick);
    let shouldFlipBackward = isFlipped && ((deltaX > 0 && dragPercentage > dragThreshold) || isClick);

    if (shouldFlipForward) {
        currentPaper.style.transform = `rotateY(-180deg)`;
        currentPaper.classList.add('flipped');
        currentLocation++;
    } else if (shouldFlipBackward) {
        currentPaper.style.transform = `rotateY(0deg)`;
        currentPaper.classList.remove('flipped');
        currentLocation--;
    } else {
        // Если не дотянули — пружиним обратно
        currentPaper.style.transform = `rotateY(${initialRotation}deg)`;
    }

    updateBookPosition();

    // Ждем окончания анимации (500мс), снимаем блок и наводим порядок в слоях
    setTimeout(() => {
        isAnimating = false;
        updateAllZIndexes();
        currentPaper = null;
    }, 500); 
});

// --- 5. Центрирование альбома ---
function updateBookPosition() {
    if (currentLocation === 1) {
        book.style.transform = "translateX(0%)";
    } else if (currentLocation === maxLocation) {
        book.style.transform = "translateX(100%)";
    } else {
        book.style.transform = "translateX(50%)";
    }
}
// --- ДОБАВЛЕНИЯ ДЛЯ ДЕБАГА И ЗУМА --- //

// 1. Показ размеров в углу
const debugInfo = document.getElementById('debug-info');
function updateDebugSize() {
    if (debugInfo) {
        debugInfo.innerText = `Размер: ${book.offsetWidth}px x ${book.offsetHeight}px`;
    }
}
// Обновляем при старте и при любом изменении окна
// Обновляем при старте и при любом изменении окна (включая поворот телефона)
window.addEventListener('resize', () => {
    updateDebugSize();
    
    // СБРОС ЗУМА: при повороте экрана возвращаем масштаб в 1,
    // чтобы верстка пересчиталась чисто и независимо под новые размеры экрана
    currentScale = 1;
    bookContainer.style.transform = `scale(${currentScale})`;
});


// 2. Логика приближения (Zoom) альбома
const bookContainer = document.querySelector('.book-container');
let currentScale = 1;
const minScale = 1; // Максимальное отдаление
const maxScale = 2.0; // Максимальное приближение

// Зум колесиком мыши (ПК)
window.addEventListener('wheel', (e) => {
    currentScale += e.deltaY * -0.001; // Скорость зума
    currentScale = Math.min(Math.max(minScale, currentScale), maxScale); // Ограничиваем пределы
    bookContainer.style.transform = `scale(${currentScale})`;
}, { passive: false });

// Зум двумя пальцами (Мобилки)
let initialDistance = null;

document.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
        isDragging = false; // Блокируем случайное перелистывание при зуме
        // Вычисляем расстояние между двумя пальцами
        initialDistance = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
    }
});

document.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && initialDistance) {
        e.preventDefault(); // Блокируем стандартные реакции браузера
        
        let currentDistance = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
        
        // Считаем разницу и меняем масштаб
        let diff = currentDistance - initialDistance;
        currentScale += diff * 0.005; // Чувствительность зума пальцами
        currentScale = Math.min(Math.max(minScale, currentScale), maxScale);
        
        bookContainer.style.transform = `scale(${currentScale})`;
        
        initialDistance = currentDistance; // Обновляем для плавности
    }
}, { passive: false });

document.addEventListener('touchend', (e) => {
    // Сбрасываем дистанцию, если убрали один или оба пальца
    if (e.touches.length < 2) {
        initialDistance = null;
    }
});

// --- ЛОГИКА СЧЕТЧИКА ВРЕМЕНИ В СЕКУНДАХ --- //

// НАСТРОЙКА ДАТЫ: Укажи здесь свою дату в формате (Год, Месяц - 1, День, Часы, Минуты, Секунды)
// ВАЖНО: В JavaScript месяцы считаются с 0 (0 — январь, 1 — февраль, ..., 11 — декабрь)
// Пример ниже: 14 февраля 2026 года, 12 часов дня, 00 минут, 00 секунд
const targetDate = new Date(2022, 8, 2, 8, 50, 0); 

const secondsDisplay = document.getElementById('seconds-display');

function updateTimeCounter() {
    if (!secondsDisplay) return;

    const now = new Date(); // Текущее время
    const differenceInMs = now - targetDate; // Разница в миллисекундах
    
    // Переводим миллисекунды в секунды
    const differenceInSeconds = Math.floor(differenceInMs / 1000);

    if (differenceInSeconds < 0) {
        // Если выбранная дата еще не наступила
        secondsDisplay.innerText = "Дата еще не наступила";
    } else {
        // Выводим секунды с красивым разделением разрядов (например: 1 234 567 вместо 1234567)
        secondsDisplay.innerText = differenceInSeconds.toLocaleString('ru-RU');
    }
}

// Запускаем функцию каждую секунду (1000 миллисекунд)
setInterval(updateTimeCounter, 1000);

// Вызываем один раз сразу при загрузке страницы, чтобы не ждать первую секунду
updateTimeCounter();