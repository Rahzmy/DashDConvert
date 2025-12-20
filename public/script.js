document.addEventListener('DOMContentLoaded', () => {
    
    // =========================================
    // 1. INISIALISASI DOM ELEMENTS
    // =========================================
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

    // =========================================
    // 2. LOGIKA UTAMA (WAJIB JALAN DULUAN)
    // =========================================

    // Fungsi Update Opsi Output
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

    // Fungsi Reset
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

    // Fungsi Handle File Upload
    function handleFiles(files) {
        if(files.length > 0) {
            const file = files[0];
            const ext = file.name.split('.').pop().toLowerCase();
            
            // Cek ekstensi (Validasi)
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
            
            // Update UI
            dropZone.style.display = 'none';
            filePreview.style.display = 'flex';
            convertBtn.disabled = false; // Aktifkan tombol convert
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

    // Event Listeners (Harus dipasang segera)
    inputFormat.addEventListener('change', updateOptions);
    outputFormat.addEventListener('change', updateInstruction);
    fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

    // Drag & Drop
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); });
    });
    dropZone.addEventListener('dragover', () => dropZone.classList.add('dragover'));
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
        dropZone.classList.remove('dragover');
        handleFiles(e.dataTransfer.files);
    });

    // =========================================
    // 3. LOGIKA KONVERSI (BACKEND)
    // =========================================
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

    // =========================================
    // 4. ANIMASI MATA
    // =========================================
    document.addEventListener('mousemove', (e) => {
        const eyes = document.querySelectorAll('.eye');
        eyes.forEach(eye => {
            const rect = eye.getBoundingClientRect();
            const eyeCenterX = rect.left + rect.width / 2;
            const eyeCenterY = rect.top + rect.height / 2;
            const angleDeg = Math.atan2(e.clientY - eyeCenterY, e.clientX - eyeCenterX) * (180 / Math.PI);
            const pupil = eye.querySelector('.pupil');
            if(pupil) pupil.style.transform = `rotate(${angleDeg}deg) translateX(12px)`;
        });
    });

    // =========================================
    // 5. RIWAYAT (HISTORY)
    // =========================================
    function loadHistory() {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
        historyList.innerHTML = '';
        if (history.length === 0) {
            historyList.innerHTML = '<li class="history-item empty-msg">Belum ada riwayat.</li>';
            return;
        }
        history.slice().reverse().forEach(item => {
            const li = document.createElement('li');
            li.className = 'history-item';
            let downloadLink = item.fileUrl ? item.fileUrl : '#';
            let disabledClass = item.fileUrl ? '' : 'style="opacity:0.5; cursor:not-allowed;"';
            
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
        history.push({ fileName, downloadName, type, date: dateStr, fileUrl });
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

    // Jalankan Fungsi Awal
    updateOptions(); // Ini yang membuat dropdown output terisi!
    loadHistory();

    // =========================================
    // 6. GOOGLE DRIVE (OPSIONAL & TERISOLASI)
    // =========================================
    // Kode ini di taruh paling bawah supaya kalau error tidak merusak fitur utama
    
    // --> MASUKKAN KEY DI SINI <--
    const API_KEY = ''; 
    const CLIENT_ID = '';
    const APP_ID = ''; 
    const SCOPES = 'https://www.googleapis.com/auth/drive.readonly';

    let tokenClient;
    let accessToken = null;
    let pickerInited = false;

    // Fungsi Pembantu Load Library Google
    function loadGoogleScripts() {
        if(typeof gapi !== 'undefined') gapi.load('client:picker', async () => {
            await gapi.client.load('https://www.googleapis.com/discovery/v1/apis/drive/v3/rest');
            pickerInited = true;
        });

        if(typeof google !== 'undefined') {
            tokenClient = google.accounts.oauth2.initTokenClient({
                client_id: CLIENT_ID,
                scope: SCOPES,
                callback: '', 
            });
        }
    }

    // Coba load jika library sudah ada
    try {
        loadGoogleScripts();
    } catch(e) {
        console.log("Google API belum siap (abaikan jika tidak pakai Drive)");
    }

    if(driveBtn) {
        driveBtn.addEventListener('click', () => {
            if (!API_KEY || !CLIENT_ID) {
                alert("Fitur Google Drive belum disetting. Silakan gunakan upload 'Lokal'.");
                return;
            }
            if(!tokenClient) {
                 alert("Sedang memuat Google API, coba sesaat lagi...");
                 loadGoogleScripts();
                 return;
            }
            
            tokenClient.callback = async (response) => {
                if (response.error !== undefined) throw (response);
                accessToken = response.access_token;
                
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
                        .setCallback((data) => {
                            if (data.action === google.picker.Action.PICKED) {
                                const doc = data.docs[0];
                                fetch(`https://www.googleapis.com/drive/v3/files/${doc.id}?alt=media`, {
                                    headers: { 'Authorization': 'Bearer ' + accessToken }
                                })
                                .then(res => res.blob())
                                .then(blob => {
                                    handleFiles([new File([blob], doc.name, { type: blob.type })]);
                                })
                                .catch(err => showError("Gagal ambil file Drive: " + err.message));
                            }
                        })
                        .build();
                    picker.setVisible(true);
                }
            };

            if (accessToken === null) {
                tokenClient.requestAccessToken({prompt: 'consent'});
            } else {
                tokenClient.requestAccessToken({prompt: ''});
            }
        });
    }
});
