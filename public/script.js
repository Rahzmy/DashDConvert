/* =========================================
   1. INISIALISASI VARIABEL & DOM
   ========================================= */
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
const driveBtn = document.getElementById('driveBtn');
const uploadStatus = document.getElementById('uploadStatus');
const resultContainer = document.getElementById('resultContainer');
const downloadResultBtn = document.getElementById('downloadResultBtn');

let currentFile = null;
let currentDownloadUrl = null;
let currentDownloadName = null;

/* =========================================
   2. ANIMASI MATA (LOGIKA DIPERBAIKI)
   ========================================= */
document.addEventListener('mousemove', (e) => {
    const eyes = document.querySelectorAll('.eye');
    
    eyes.forEach(eye => {
        // Cari titik tengah mata
        const rect = eye.getBoundingClientRect();
        const eyeCenterX = rect.left + rect.width / 2;
        const eyeCenterY = rect.top + rect.height / 2;

        // Cari posisi mouse
        const mouseX = e.clientX;
        const mouseY = e.clientY;

        // Hitung sudut
        const deltaX = mouseX - eyeCenterX;
        const deltaY = mouseY - eyeCenterY;
        const angleRad = Math.atan2(deltaY, deltaX);
        const angleDeg = angleRad * (180 / Math.PI);

        // Gerakkan pupil
        const pupil = eye.querySelector('.pupil');
        // Jarak geser pupil (12px)
        pupil.style.transform = `rotate(${angleDeg}deg) translateX(12px)`;
    });
});

/* =========================================
   3. GOOGLE DRIVE INTEGRATION (SAFE MODE)
   ========================================= */
// ISI DENGAN API KEY ANDA (Jika kosong, tombol Drive akan beri peringatan, tapi web TIDAK error)
const API_KEY = ''; 
const CLIENT_ID = '';
const APP_ID = ''; 

const SCOPES = 'https://www.googleapis.com/auth/drive.readonly';
let tokenClient;
let accessToken = null;
let pickerInited = false;
let gisInited = false;

// Fungsi Load Google API
function gapiLoaded() {
    gapi.load('client:picker', initializePicker);
}

async function initializePicker() {
    await gapi.client.load('https://www.googleapis.com/discovery/v1/apis/drive/v3/rest');
    pickerInited = true;
}

function gisLoaded() {
    tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: '', 
    });
    gisInited = true;
}

// Cek apakah library Google berhasil dimuat
if (typeof gapi !== 'undefined') gapiLoaded();
if (typeof google !== 'undefined') gisLoaded();

// Tombol Drive Click Listener
if(driveBtn) {
    driveBtn.addEventListener('click', () => {
        // Cek jika API Key masih kosong
        if (!API_KEY || API_KEY === '') {
            alert("Fitur Google Drive belum dikonfigurasi oleh pemilik website.");
            return;
        }
        handleAuthClick();
    });
}

function handleAuthClick() {
    tokenClient.callback = async (response) => {
        if (response.error !== undefined) {
            throw (response);
        }
        accessToken = response.access_token;
        createPicker();
    };

    if (accessToken === null) {
        tokenClient.requestAccessToken({prompt: 'consent'});
    } else {
        tokenClient.requestAccessToken({prompt: ''});
    }
}

function createPicker() {
    if (pickerInited && accessToken) {
        const view = new google.picker.View(google.picker.ViewId.DOCS);
        view.setMimeTypes("application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/jpeg,image/png");

        const picker = new google.picker.PickerBuilder()
            .enableFeature(google.picker.Feature.NAV_HIDDEN)
            .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
            .setAppId(APP_ID)
            .setOAuthToken(accessToken)
            .addView(view)
            .setDeveloperKey(API_KEY)
            .setCallback(pickerCallback)
            .build();
        picker.setVisible(true);
    }
}

async function pickerCallback(data) {
    if (data.action === google.picker.Action.PICKED) {
        const doc = data.docs[0];
        const fileId = doc.id;
        const fileName = doc.name;
        
        try {
            btnText.innerText = "Mengunduh dari Drive...";
            loader.style.display = "block";
            convertBtn.disabled = true;

            const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
                headers: { 'Authorization': 'Bearer ' + accessToken }
            });
            
            if(!response.ok) throw new Error("Gagal mengunduh file dari Drive");

            const blob = await response.blob();
            const file = new File([blob], fileName, { type: blob.type });
            
            handleFiles([file]);

            btnText.innerText = "Konversi Sekarang";
            loader.style.display = "none";
        } catch (err) {
            console.error(err);
            showError("Gagal mengambil file: " + err.message);
            loader.style.display = "none";
            btnText.innerText = "Konversi Sekarang";
        }
    }
}

/* =========================================
   4. LOGIKA UTAMA (CONVERT & UI)
   ========================================= */

// Update Opsi Output saat Input berubah
function updateOptions() {
    const val = inputFormat.value;
    outputFormat.innerHTML = ''; 

    if (val === 'pdf') {
        addOption('docx', 'Word (.docx)');
        addOption('pptx', 'PowerPoint (.pptx)');
        addOption('jpg', 'Gambar (.jpg) -> ZIP');
    } else if (val === 'docx') {
        addOption('pdf', 'PDF (.pdf)');
        addOption('jpg', 'Gambar (.jpg) -> ZIP');
    } else if (val === 'pptx') {
        addOption('pdf', 'PDF (.pdf)');
        addOption('jpg', 'Gambar (.jpg) -> ZIP');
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
    currentDownloadUrl = null;
    dropZone.style.display = 'block';
    filePreview.style.display = 'none';
    convertBtn.disabled = true;
    convertBtn.style.display = 'flex';
    errorMsg.style.display = 'none';
    
    if(uploadStatus) uploadStatus.style.display = 'none';
    if(resultContainer) resultContainer.style.display = 'none';
}

// Event Listeners
inputFormat.addEventListener('change', updateOptions);
outputFormat.addEventListener('change', updateInstruction);
fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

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
        
        // Cek ekstensi sederhana
        if (inputFormat.value === 'jpg') {
            if (!['jpg','jpeg','png'].includes(ext)) {
                showError("Format salah! Harap upload gambar.");
                return;
            }
        } else if (ext !== inputFormat.value) {
            showError(`Format salah! Harap upload file .${inputFormat.value}`);
            return;
        }
        
        currentFile = file;
        filenameSpan.innerText = file.name;
        
        dropZone.style.display = 'none';
        filePreview.style.display = 'flex';
        convertBtn.disabled = false;
        errorMsg.style.display = 'none';
        if(resultContainer) resultContainer.style.display = 'none';
        if(uploadStatus) uploadStatus.style.display = 'flex';
    }
}

function showError(msg) {
    errorMsg.innerText = msg;
    errorMsg.style.display = 'block';
    if(uploadStatus) uploadStatus.style.display = 'none';
}

convertBtn.addEventListener('click', async () => {
    if(!currentFile) return;

    convertBtn.disabled = true;
    btnText.style.display = 'none';
    loader.style.display = 'block';
    errorMsg.style.display = 'none';
    if(uploadStatus) uploadStatus.style.display = 'none';

    const formData = new FormData();
    formData.append('file', currentFile);
    formData.append('target_format', outputFormat.value);

    try {
        const response = await fetch('/api/convert', { method: 'POST', body: formData });

        if(response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            
            let downloadExt = outputFormat.value;
            if (outputFormat.value === 'jpg' || outputFormat.value === 'png') {
                downloadExt = 'zip';
            }
            const finalFileName = currentFile.name.replace(/\.[^/.]+$/, "") + '.' + downloadExt;
            
            currentDownloadUrl = url;
            currentDownloadName = finalFileName;

            // Tampilkan Hasil
            btnText.innerText = "Konversi Selesai"; 
            loader.style.display = 'none';
            convertBtn.style.display = 'none'; 
            if(resultContainer) resultContainer.style.display = 'block';

            saveHistory(currentFile.name, finalFileName, `${inputFormat.value.toUpperCase()} ➝ ${outputFormat.value.toUpperCase()}`, url);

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
        convertBtn.style.display = 'flex';
        showError(error.message);
    }
});

if(downloadResultBtn) {
    downloadResultBtn.addEventListener('click', () => {
        if(currentDownloadUrl && currentDownloadName) {
            const a = document.createElement('a');
            a.href = currentDownloadUrl;
            a.download = currentDownloadName;
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
    });
}

/* =========================================
   5. RIWAYAT (HISTORY)
   ========================================= */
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
        let downloadLink = item.fileUrl ? item.fileUrl : '#';
        let disabledClass = item.fileUrl ? '' : 'style="opacity:0.5; cursor:not-allowed; pointer-events:none;"';
        
        li.innerHTML = `
            <div class="history-info">
                <div class="history-date">${item.date}</div>
                <span class="history-name" title="${item.fileName}">${item.fileName}</span>
                <span class="history-badge">${item.type}</span>
            </div>
            <a href="${downloadLink}" download="${item.downloadName}" class="btn-download-mini" ${disabledClass}>
                <i class="fa-solid fa-download"></i>
            </a>
        `;
        historyList.appendChild(li);
    });
}

function saveHistory(fileName, downloadName, type, fileUrl) {
    const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID') + ' ' + now.toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'});
    const newItem = { fileName, downloadName, type, date: dateStr, fileUrl };
    history.push(newItem);
    if (history.length > 10) history.shift();
    localStorage.setItem('convertHistory', JSON.stringify(history));
    loadHistory();
}

window.clearHistory = function() {
    if(confirm('Hapus semua riwayat?')) {
        localStorage.removeItem('convertHistory');
        loadHistory();
    }
}

// Init
updateOptions();
loadHistory();
