// DOM ELEMENTS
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

// New DOM Elements
const uploadStatus = document.getElementById('uploadStatus');
const resultContainer = document.getElementById('resultContainer');
const downloadResultBtn = document.getElementById('downloadResultBtn');
const driveBtn = document.getElementById('driveBtn');

let currentFile = null;
let currentDownloadUrl = null;
let currentDownloadName = null;

// --- GOOGLE DRIVE CONFIGURATION ---
// Dapatkan API KEY & CLIENT ID di https://console.cloud.google.com/
const API_KEY = 'MASUKKAN_API_KEY_GOOGLE_ANDA_DISINI';
const CLIENT_ID = 'MASUKKAN_CLIENT_ID_GOOGLE_ANDA_DISINI';
const APP_ID = 'MASUKKAN_PROJECT_NUMBER_ANDA_DISINI'; 

// Scopes untuk membaca file drive
const SCOPES = 'https://www.googleapis.com/auth/drive.readonly';

let tokenClient;
let accessToken = null;
let pickerInited = false;
let gisInited = false;

// --- INIT GOOGLE API ---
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
        callback: '', // defined later
    });
    gisInited = true;
}

// Load Scripts Programmatically if not in HTML or ensure they run
if (typeof gapi !== 'undefined') gapiLoaded();
if (typeof google !== 'undefined') gisLoaded();
// Note: In HTML we used <script src="..." onload="gapiLoaded()"> etc pattern normally, 
// but here we rely on window load or manual check.
window.onload = () => {
    if(window.gapi) gapiLoaded();
    if(window.google) gisLoaded();
    updateOptions();
    loadHistory();
}

// --- DRIVE BUTTON LOGIC ---
driveBtn.addEventListener('click', handleAuthClick);

function handleAuthClick() {
    if (!API_KEY || API_KEY === 'MASUKKAN_API_KEY_GOOGLE_ANDA_DISINI') {
        alert("Harap konfigurasi API KEY Google Drive di script.js terlebih dahulu!");
        return;
    }
    
    tokenClient.callback = async (response) => {
        if (response.error !== undefined) {
            throw (response);
        }
        accessToken = response.access_token;
        createPicker();
    };

    if (accessToken === null) {
        // Prompt the user to select a Google Account and ask for consent to share their data
        // when establishing a new session.
        tokenClient.requestAccessToken({prompt: 'consent'});
    } else {
        // Skip display of account chooser and consent dialog for an existing session.
        tokenClient.requestAccessToken({prompt: ''});
    }
}

function createPicker() {
    if (pickerInited && accessToken) {
        const view = new google.picker.View(google.picker.ViewId.DOCS);
        // Filter based on input format logic could be added here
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
        
        // Fetch file content from Drive
        try {
            btnText.innerText = "Mengunduh dari Drive...";
            loader.style.display = "block";
            convertBtn.disabled = true;

            const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
                headers: {
                    'Authorization': 'Bearer ' + accessToken
                }
            });
            
            if(!response.ok) throw new Error("Gagal mengunduh file dari Drive");

            const blob = await response.blob();
            // Create a File object from Blob to mimic local upload
            const file = new File([blob], fileName, { type: blob.type });
            
            handleFiles([file]);

            btnText.innerText = "Konversi Sekarang";
            loader.style.display = "none";
        } catch (err) {
            console.error(err);
            showError("Gagal mengambil file dari Google Drive: " + err.message);
            loader.style.display = "none";
            btnText.innerText = "Konversi Sekarang";
        }
    }
}

// --- EXISTING LOGIC WITH UPDATES ---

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
    convertBtn.style.display = 'flex'; // Pastikan tombol convert muncul lagi
    errorMsg.style.display = 'none';
    
    // Reset Status Elements
    uploadStatus.style.display = 'none';
    resultContainer.style.display = 'none';
}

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
        
        // Simple extension check
        if(ext !== inputFormat.value && inputFormat.value !== 'jpg' && ext !== 'jpeg') { 
             // Note: JPG checking logic simplified for brevity
             if(inputFormat.value === 'jpg' && !['jpg','jpeg','png'].includes(ext)) {
                showError(`Format salah! Harap upload file .${inputFormat.value}`);
                return;
             } else if (inputFormat.value !== 'jpg' && ext !== inputFormat.value) {
                showError(`Format salah! Harap upload file .${inputFormat.value}`);
                return;
             }
        }
        
        currentFile = file;
        filenameSpan.innerText = file.name;
        
        // UI Updates
        dropZone.style.display = 'none';
        filePreview.style.display = 'flex';
        convertBtn.disabled = false;
        errorMsg.style.display = 'none';
        resultContainer.style.display = 'none'; // Sembunyikan hasil lama jika ada

        // SHOW UPLOAD SUCCESS MESSAGE
        uploadStatus.style.display = 'flex';
    }
}

function showError(msg) {
    errorMsg.innerText = msg;
    errorMsg.style.display = 'block';
    // Hide successes on error
    uploadStatus.style.display = 'none';
    resultContainer.style.display = 'none';
}

convertBtn.addEventListener('click', async () => {
    if(!currentFile) return;

    convertBtn.disabled = true;
    btnText.style.display = 'none';
    loader.style.display = 'block';
    errorMsg.style.display = 'none';
    // Hide upload status while processing to clean UI
    uploadStatus.style.display = 'none'; 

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
            
            // Simpan URL dan Nama untuk tombol download manual
            currentDownloadUrl = url;
            currentDownloadName = finalFileName;

            // SHOW CONVERT SUCCESS & DOWNLOAD BUTTON
            // 1. Matikan loader
            btnText.innerText = "Konversi Selesai"; 
            loader.style.display = 'none';
            convertBtn.style.display = 'none'; // Sembunyikan tombol convert

            // 2. Tampilkan Container Hasil
            resultContainer.style.display = 'block';

            // 3. Simpan ke Riwayat
            saveHistory(
                currentFile.name, 
                finalFileName,
                `${inputFormat.value.toUpperCase()} ➝ ${outputFormat.value.toUpperCase()}`,
                url 
            );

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

// Logic tombol Download Manual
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

// ... (Sisa fungsi loadHistory, saveHistory, clearHistory, dan animasi mata tetap sama) ...
// Copy paste fungsi-fungsi tersebut dari kode sebelumnya di sini.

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

document.addEventListener('mousemove', (e) => {
    const eyes = document.querySelectorAll('.eye');
    eyes.forEach(eye => {
        const rect = eye.getBoundingClientRect();
        const eyeCenterX = rect.left + rect.width / 2;
        const eyeCenterY = rect.top + rect.height / 2;
        const mouseX = e.clientX;
        const mouseY = e.clientY;
        const deltaX = mouseX - eyeCenterX;
        const deltaY = mouseY - eyeCenterY;
        const angleRad = Math.atan2(deltaY, deltaX);
        const angleDeg = angleRad * (180 / Math.PI);
        const pupil = eye.querySelector('.pupil');
        pupil.style.transform = `rotate(${angleDeg}deg) translateX(12px)`;
    });
});
