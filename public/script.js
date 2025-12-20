const inputFormat = document.getElementById('inputFormat');
const outputFormat = document.getElementById('outputFormat');
const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('drop-zone');
const filePreview = document.getElementById('file-preview');
const filenameSpan = document.getElementById('filename');
const convertBtn = document.getElementById('convertBtn');
const instructionText = document.getElementById('instruction-text');
const errorMsg = document.getElementById('errorMsg');
const btnText = document.getElementById('btnText');
const loader = document.getElementById('loader');
const historyList = document.getElementById('historyList');

let currentFile = null;

// --- LOGIC MENU OPSI ---
function updateOptions() {
    const val = inputFormat.value;
    outputFormat.innerHTML = ''; 
    if (val === 'pdf') {
        addOption('docx', 'Word (.docx)');
        addOption('pptx', 'PowerPoint (.pptx)');
        addOption('jpg', 'Gambar (.jpg)');
    } else if (val === 'docx') {
        addOption('pdf', 'PDF (.pdf)');
        addOption('jpg', 'Gambar (.jpg)');
    } else if (val === 'pptx') {
        addOption('pdf', 'PDF (.pdf)');
        addOption('jpg', 'Gambar (.jpg)');
    } else if (val === 'jpg') {
        addOption('pdf', 'PDF (.pdf)');
        addOption('docx', 'Word (.docx)');
    }
    updateInstruction();
}

function addOption(value, text) {
    const opt = document.createElement('option');
    opt.value = value;
    opt.innerText = text;
    outputFormat.appendChild(opt);
}

function updateInstruction() {
    instructionText.innerText = `Upload .${inputFormat.value} untuk diubah ke .${outputFormat.value}`;
    fileInput.accept = `.${inputFormat.value}`;
    fileInput.value = ''; 
    resetFile();
}

window.resetFile = function() {
    currentFile = null;
    dropZone.style.display = 'block';
    filePreview.style.display = 'none';
    convertBtn.disabled = true;
    errorMsg.style.display = 'none';
}

inputFormat.addEventListener('change', updateOptions);
outputFormat.addEventListener('change', updateInstruction);
fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

// --- DRAG & DROP ---
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
    dropZone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); });
});
dropZone.addEventListener('dragover', () => dropZone.classList.add('dragover'));
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
    dropZone.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
});

function handleFiles(files) {
    if(files.length > 0) {
        const file = files[0];
        const ext = file.name.split('.').pop().toLowerCase();
        if(ext !== inputFormat.value) {
            showError(`Format salah! Harap upload file .${inputFormat.value}`);
            return;
        }
        currentFile = file;
        filenameSpan.innerText = file.name;
        dropZone.style.display = 'none';
        filePreview.style.display = 'flex';
        convertBtn.disabled = false;
        errorMsg.style.display = 'none';
    }
}

function showError(msg) {
    errorMsg.innerText = msg;
    errorMsg.style.display = 'block';
}

// --- PROSES KONVERSI ---
convertBtn.addEventListener('click', async () => {
    if(!currentFile) return;

    convertBtn.disabled = true;
    btnText.style.display = 'none';
    loader.style.display = 'block';
    errorMsg.style.display = 'none';

    const formData = new FormData();
    formData.append('file', currentFile);
    formData.append('target_format', outputFormat.value);

    try {
        // Panggil Backend Cloudflare
        const response = await fetch('/api/convert', { method: 'POST', body: formData });

        if(response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            
            // Cek nama file dari header jika ada
            let downloadName = "hasil-konversi." + outputFormat.value;
            const contentDisp = response.headers.get('Content-Disposition');
            if (contentDisp && contentDisp.includes('filename=')) {
                downloadName = contentDisp.split('filename=')[1].replace(/"/g, '');
            }

            const a = document.createElement('a');
            a.href = url;
            a.download = downloadName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            
            saveHistory(currentFile.name, downloadName, `${inputFormat.value} -> ${outputFormat.value}`, url);

            btnText.innerText = "Selesai!";
            btnText.style.display = 'block';
            loader.style.display = 'none';
            setTimeout(() => {
                btnText.innerText = "Konversi Lagi";
                convertBtn.disabled = false;
                resetFile();
            }, 3000);
        } else {
            const errData = await response.json();
            throw new Error(errData.error || "Gagal menghubungi server");
        }
    } catch (error) {
        console.error(error);
        btnText.style.display = 'block';
        btnText.innerText = "Coba Lagi";
        loader.style.display = 'none';
        convertBtn.disabled = false;
        showError(error.message);
    }
});

// --- RIWAYAT & ANIMASI MATA ---
function loadHistory() {
    const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
    historyList.innerHTML = '';
    if (history.length === 0) {
        historyList.innerHTML = '<li class="history-item" style="justify-content:center; color: #64748b;">Belum ada riwayat.</li>';
        return;
    }
    history.slice().reverse().forEach(item => {
        const li = document.createElement('li');
        li.className = 'history-item';
        li.innerHTML = `
            <div class="history-info">
                <div class="history-date">${item.date}</div>
                <span class="history-name" title="${item.fileName}">${item.fileName}</span>
                <span class="history-badge">${item.type}</span>
            </div>
            <a href="${item.fileUrl}" download="${item.downloadName}" class="btn-download-mini"><i class="fa-solid fa-download"></i></a>
        `;
        historyList.appendChild(li);
    });
}

function saveHistory(fileName, downloadName, type, fileUrl) {
    const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID') + ' ' + now.toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'});
    history.push({ fileName, downloadName, type, date: dateStr, fileUrl });
    if (history.length > 10) history.shift();
    localStorage.setItem('convertHistory', JSON.stringify(history));
    loadHistory();
}

window.clearHistory = function() {
    if(confirm('Hapus semua riwayat?')) { localStorage.removeItem('convertHistory'); loadHistory(); }
}

document.addEventListener('mousemove', (e) => {
    const eyes = document.querySelectorAll('.eye');
    eyes.forEach(eye => {
        const rect = eye.getBoundingClientRect();
        const x = (rect.left + rect.width / 2);
        const y = (rect.top + rect.height / 2);
        const rad = Math.atan2(e.clientX - x, e.clientY - y);
        const rot = (rad * (180 / Math.PI) * -1) + 180;
        eye.querySelector('.pupil').style.transform = `rotate(${rot}deg) translateX(12px)`;
    });
});

updateOptions();
loadHistory();
