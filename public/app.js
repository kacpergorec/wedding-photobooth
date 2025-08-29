// Config
const FLASH_DURATION = 0.5;
const FLASH_OFFSET = 200; // ms before capture
const CAPTURE_COUNTDOWN = 5;
const CAPTURE_COUNT = 3;
const CAPTURE_INTERVAL = 3;
const PRINT_COOLDOWN = 10; // seconds
const SHEETS_REFILL_AMOUNT = 2;
const TONER_REFILL_AMOUNT = 3;

// Elements
const video = document.getElementById('video');
const status = document.getElementById('status');
const flash = document.getElementById('flash');
const overlay = document.getElementById('overlay');
const printCountEl = document.getElementById('printCount');
const sheetsLeftEl = document.getElementById('sheetsLeft');
const tonerLeftEl = document.getElementById('tonerLeft');
const refillBtn = document.getElementById('refillBtn');
const refillTonerBtn = document.getElementById('refillTonerBtn');

// States
const STATE_IDLE = 'idle';
const STATE_SHOOTING = 'shooting';
const STATE_PROCESSING = 'processing';
const STATE_PRINTING = 'printing';
let state = STATE_IDLE;

// Local storage
let sheetsLeft = localStorage.getItem('sheetsLeft') === null ? SHEETS_REFILL_AMOUNT : parseInt(localStorage.getItem('sheetsLeft'));
let tonerLeft = localStorage.getItem('tonerLeft') === null ? TONER_REFILL_AMOUNT : parseInt(localStorage.getItem('tonerLeft'));
let printCount = localStorage.getItem('printCount') === null ? 0 : parseInt(localStorage.getItem('printCount'));


// Init camera
navigator.mediaDevices.getUserMedia({ video: true })
    .then(stream => {
        video.srcObject = stream;
        updateStatus();
    })
    .catch(err => {
        console.error('Camera error:', err);
        status.textContent = 'Nie udało się uzyskać dostępu do kamery';
    });

// Key listener
document.addEventListener('keydown', e => {
    if ((e.code === 'Space' || e.key.toLowerCase() === 'b') && state === STATE_IDLE) {
        startShooting();
    }
});

// Helpers
function updateStatus(message) {
    switch (state) {
        case STATE_IDLE:
            status.textContent = message || 'Kamera gotowa';
            overlay.style.display = 'flex';
            break;
        case STATE_SHOOTING:
            status.textContent = message;
            overlay.style.display = 'none';
            break;
        case STATE_PROCESSING:
            status.textContent = message || 'Przetwarzanie zdjęć...';
            overlay.style.display = 'none';
            break;
        case STATE_PRINTING:
            status.textContent = message || 'Czekaj na wydruk...';
            overlay.style.display = 'none';
            break;
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Shooting flow
async function startShooting() {
    if (sheetsLeft <= 0 || tonerLeft <= 0) {
        alert('Brak papieru lub tonera! Zawołaj Pana Młodego :)');
        return;
    }

    state = STATE_SHOOTING;

    // Countdown before first shot
    for (let i = CAPTURE_COUNTDOWN; i > 0; i--) {
        updateStatus(`Odliczanie: ${i}`);
        await sleep(1000);
    }

    const photos = [];

    for (let i = 0; i < CAPTURE_COUNT; i++) {
        // Flash before capture
        flashScreen();
        await sleep(FLASH_OFFSET);

        // Take photo
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 320;
        canvas.height = video.videoHeight || 240;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        photos.push(canvas.toDataURL('image/jpeg'));

        if (i < CAPTURE_COUNT - 1) {
            // Countdown between shots
            for (let j = CAPTURE_INTERVAL; j > 0; j--) {
                updateStatus(`Następne zdjęcie za: ${j}`);
                await sleep(1000);
            }
        }
    }

    // Send photos
    state = STATE_PROCESSING;
    updateStatus();
    const sendStatus = await sendPhotos(photos);

    if (!sendStatus) {
        state = STATE_IDLE;
        return;
    }

    // Printing cooldown
    state = STATE_PRINTING;
    for (let i = PRINT_COOLDOWN; i > 0; i--) {
        updateStatus(`Czekaj na wydruk: ${i}s`);
        await sleep(1000);
    }

    // Back to idle
    state = STATE_IDLE;
    updateStatus();
}

async function sendPhotos(photos) {
    if (sheetsLeft <= 0 || tonerLeft <= 0) {
        updateStatus('Brak papieru lub tonera! Zawołaj Pana Młodego :)');
        return false;
    }

    const blobs = photos.map(dataUrl => {
        const byteString = atob(dataUrl.split(',')[1]);
        const arrayBuffer = new ArrayBuffer(byteString.length);
        const intArray = new Uint8Array(arrayBuffer);
        for (let i = 0; i < byteString.length; i++) intArray[i] = byteString.charCodeAt(i);
        return new Blob([intArray], { type: 'image/jpeg' });
    });

    const formData = new FormData();
    blobs.forEach((blob, idx) => formData.append('photos', blob, `${idx}.jpg`));

    try {
        const res = await fetch('/upload', { method: 'POST', body: formData });
        if (res.ok) {
            updateStatus('Zdjęcia wysłane i zapisane');
            // Update printer resources
            sheetsLeft -= 1;
            tonerLeft -= 1;
            printCount += 1;
            localStorage.setItem('sheetsLeft', sheetsLeft);
            localStorage.setItem('tonerLeft', tonerLeft);
            localStorage.setItem('printCount', printCount);
            updatePrinterUI();

            return true;
        } else {
            updateStatus('Błąd przy wysyłaniu zdjęć');
            console.error('Błąd przy wysyłaniu');

            return false;
        }
    } catch (e) {
        updateStatus('Błąd sieci podczas wysyłania');
        console.error('Fetch error:', e);

        return false;
    }
}

updatePrinterUI();

function flashScreen() {
    flash.style.opacity = '1';
    flash.style.transition = 'none';
    setTimeout(() => {
        flash.style.opacity = '0';
        flash.style.transition = `opacity ${FLASH_DURATION}s ease`;
    }, FLASH_DURATION * 1000);
}

function updatePrinterUI() {
    printCountEl.textContent = printCount;
    sheetsLeftEl.textContent = sheetsLeft;
    tonerLeftEl.textContent = tonerLeft;
}

// Refill buttons
refillBtn.addEventListener('click', () => {
    sheetsLeft = SHEETS_REFILL_AMOUNT;
    localStorage.setItem('sheetsLeft', sheetsLeft);
    updatePrinterUI();
});

refillTonerBtn.addEventListener('click', () => {
    tonerLeft = TONER_REFILL_AMOUNT;
    localStorage.setItem('tonerLeft', tonerLeft);
    updatePrinterUI();
});

// F12 TOGGLES between display none and block for #debug
const debugEl = document.getElementById('debug');
debugEl.style.display = 'none';
document.addEventListener('keydown', e => {
    if (e.key === 'F12') {
        if (debugEl.style.display === 'none' || !debugEl.style.display) {
            debugEl.style.display = 'block';
        }
        else {
            debugEl.style.display = 'none';
        }
    }
});