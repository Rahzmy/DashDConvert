document.addEventListener('DOMContentLoaded', () => {
    
    // ================= CONFIGURATION AREA =================
    // Anda harus mengisi ini agar fitur Cloud berjalan
    const GDRIVE_API_KEY = ''; 
    const GDRIVE_CLIENT_ID = '';
    const GDRIVE_APP_ID = ''; 

    const DROPBOX_APP_KEY = ''; // Dapatkan di: https://www.dropbox.com/developers/apps

    const ONEDRIVE_CLIENT_ID = ''; // Dapatkan di: Azure Portal (Microsoft)
    // ======================================================

    // DOM Elements
    const inputFormat = document.getElementById('inputFormat');
    const outputFormat = document.getElementById('outputFormat');
    const inputFormatGroup = document.getElementById('inputFormatGroup');
    const fileInput = document.getElementById('fileInput');
    const dropZone = document.getElementById('drop-zone');
    const urlInputContainer = document.getElementById('urlInputContainer');
    const urlInput = document.getElementById('urlInput');
    const filePreview = document.getElementById('file-preview');
    const filenameSpan = document.getElementById('filename');
    const convertBtn = document.getElementById('convertBtn');
    const instructionText = document.getElementById('instruction-text');
    const errorMsg = document.getElementById('errorMsg');
    const btnText = document.getElementById('btnText');
    const loader = document.getElementById('loader');
    const historyList = document.getElementById('historyList');
    const uploadStatus = document.getElementById('uploadStatus');
    const resultContainer = document.getElementById('resultContainer');
    const downloadResultBtn = document.getElementById('downloadResultBtn');
    const mainTitle = document.getElementById('mainTitle');
    const tabDoc = document.getElementById('tabDoc');
    const tabAudio = document.getElementById('tabAudio');
    const tabHtml = document.getElementById('tabHtml');

    // Cloud Buttons
    const gdriveBtn = document.getElementById('gdriveBtn');
    const onedriveBtn = document.getElementById('onedriveBtn');
    const dropboxBtn = document.getElementById('dropboxBtn');

    let currentFile = null;
    let currentDownloadUrl = null;
    let currentDownloadName = null;
    let currentMode = 'doc';

    // --- DATA FORMAT ---
    const formats = {
        doc: {
            pdf: { name: 'PDF Document (.pdf)', targets: [['docx', 'Word (.docx)'], ['pptx', 'PowerPoint (.pptx)']] },
            docx: { name: 'Word Document (.docx)', targets: [['pdf', 'PDF (.pdf)']] },
            pptx: { name: 'PowerPoint (.pptx)', targets: [['pdf', 'PDF (.pdf)']] },
            jpg: { name: 'Gambar (.jpg)', targets: [['pdf', 'PDF (.pdf)']] }
        },
        audio: {
            mp3: { name: 'MP3 Audio (.mp3)', targets: [['wav', 'WAV (.wav)']] },
            wav: { name: 'WAV Audio (.wav)', targets: [['mp3', 'MP3 (.mp3)']] },
            m4a: { name: 'M4A Audio (.m4a)', targets: [['mp3', 'MP3 (.mp3)'], ['wav', 'WAV (.wav)']] }
        },
        html: { link: { name: 'Link Website (URL)', targets: [['pdf', 'PDF Document (.pdf)']] } }
    };

    // --- FUNGSI HELPER: FETCH CLOUD FILE ---
    // Mengubah URL Cloud menjadi File Object agar bisa diproses Backend
    async function fetchCloudFile(url, name) {
        try {
            btnText.innerText = "Mengunduh dari Cloud...";
            loader.style.display = 'block';
            convertBtn.disabled = true;

            // Fetch file
            const response = await fetch(url);
            const blob = await response.blob();
            const file = new File([blob], name, { type: blob.type });

            // Masukkan ke sistem utama
            handleFiles([file]);

            btnText.innerText = "Konversi Sekarang";
            loader.style.display = 'none';
        } catch (err) {
            showError("Gagal mengambil file dari Cloud: " + err.message);
            loader.style.display = 'none';
            btnText.innerText = "Konversi Sekarang";
        }
    }

    // --- 1. GOOGLE DRIVE LOGIC ---
    let tokenClient;
    let accessToken = null;
    let pickerInited = false;

    function loadGoogle() {
        if(typeof gapi !== 'undefined') gapi.load('client:picker', async () => {
            await gapi.client.load('https://www.googleapis.com/discovery/v1/apis/drive/v3/rest');
            pickerInited = true;
        });
        if(typeof google !== 'undefined') {
            tokenClient = google.accounts.oauth2.initTokenClient({
                client_id: GDRIVE_CLIENT_ID,
                scope: 'https://www.googleapis.com/auth/drive.readonly',
                callback: '', 
            });
        }
    }
    try { loadGoogle(); } catch(e){}

    gdriveBtn.addEventListener('click', () => {
        if(!GDRIVE_API_KEY || !GDRIVE_CLIENT_ID) { alert("API Key Google belum dikonfigurasi di script.js"); return; }
        
        tokenClient.callback = async (res) => {
            if (res.error) throw res;
            accessToken = res.access_token;
            if (pickerInited && accessToken) {
                const view = new google.picker.View(google.picker.ViewId.DOCS);
                const picker = new google.picker.PickerBuilder()
                    .enableFeature(google.picker.Feature.NAV_HIDDEN)
                    .setAppId(GDRIVE_APP_ID)
                    .setOAuthToken(accessToken)
                    .addView(view)
                    .setDeveloperKey(GDRIVE_API_KEY)
                    .setCallback((data) => {
                        if (data.action === google.picker.Action.PICKED) {
                            const doc = data.docs[0];
                            fetch(`https://www.googleapis.com/drive/v3/files/${doc.id}?alt=media`, {
                                headers: { 'Authorization': 'Bearer ' + accessToken }
                            })
                            .then(r => r.blob())
                            .then(blob => handleFiles([new File([blob], doc.name, {type:blob.type})]))
                            .catch(e => showError(e.message));
                        }
                    }).build();
                picker.setVisible(true);
            }
        };
        tokenClient.requestAccessToken({prompt: ''});
    });

    // --- 2. DROPBOX LOGIC ---
    dropboxBtn.addEventListener('click', () => {
        if(!DROPBOX_APP_KEY) { alert("Dropbox App Key belum dikonfigurasi di script.js"); return; }
        
        const options = {
            success: function(files) {
                // files[0].link adalah URL download
                fetchCloudFile(files[0].link, files[0].name);
            },
            cancel: function() {},
            linkType: "direct", 
            multiselect: false,
        };
        Dropbox.choose(options);
    });

    // --- 3. ONEDRIVE LOGIC ---
    onedriveBtn.addEventListener('click', () => {
        if(!ONEDRIVE_CLIENT_ID) { alert("OneDrive Client ID belum dikonfigurasi di script.js"); return; }
        
        const odOptions = {
            clientId: ONEDRIVE_CLIENT_ID,
            action: "download",
            multiSelect: false,
            advanced: {},
            success: function(files) {
                const file = files.value[0];
                fetchCloudFile(file['@microsoft.graph.downloadUrl'], file.name);
            },
            cancel: function() {},
            error: function(e) { showError(e); }
        }
        OneDrive.open(odOptions);
    });

    // --- LOGIC UTAMA (SAMA SEPERTI SEBELUMNYA) ---
    window.switchTab = function(mode) {
        currentMode = mode;
        tabDoc.classList.remove('active');
        tabAudio.classList.remove('active');
        tabHtml.classList.remove('active');
        dropZone.style.display = 'none';
        urlInputContainer.style.display = 'none';
        inputFormatGroup.style.display = 'flex'; 

        if(mode === 'doc') {
            tabDoc.classList.add('active'); mainTitle.innerText = "Konversi Dokumen"; dropZone.style.display = 'block';
        } else if (mode === 'audio') {
            tabAudio.classList.add('active'); mainTitle.innerText = "Konversi Audio"; dropZone.style.display = 'block';
        } else if (mode === 'html') {
            tabHtml.classList.add('active'); mainTitle.innerText = "Web ke PDF"; urlInputContainer.style.display = 'block'; inputFormatGroup.style.display = 'none';
        }
        resetFile(); populateInputOptions();
    };

    function populateInputOptions() {
        inputFormat.innerHTML = '';
        const currentFormats = formats[currentMode];
        if (currentMode === 'html') { updateOutputOptions(); return; }
        for (const [key, value] of Object.entries(currentFormats)) {
            const opt = document.createElement('option');
            opt.value = key; opt.innerText = value.name; inputFormat.appendChild(opt);
        }
        updateOutputOptions();
    }

    function updateOutputOptions() {
        outputFormat.innerHTML = '';
        let targets = (currentMode === 'html') ? formats.html.link.targets : formats[currentMode][inputFormat.value]?.targets || [];
        targets.forEach(target => {
            const opt = document.createElement('option');
            opt.value = target[0]; opt.innerText = target[1]; outputFormat.appendChild(opt);
        });
        updateInstruction();
    }

    function updateInstruction() {
        instructionText.innerText = (currentMode === 'html') ? 
            "Masukkan Link Website, kami ubah jadi PDF." : 
            `Upload .${inputFormat.value} untuk diubah ke .${outputFormat.value}`;
        fileInput.accept = (currentMode !== 'html') ? `.${inputFormat.value}` : '*';
        fileInput.value = '';
    }

    window.resetFile = function() {
        currentFile = null; urlInput.value = '';
        filePreview.style.display = 'none'; convertBtn.disabled = true; convertBtn.style.display = 'flex';
        errorMsg.style.display = 'none'; uploadStatus.style.display = 'none'; resultContainer.style.display = 'none';
        if (currentMode !== 'html') dropZone.style.display = 'block';
    }

    function handleFiles(files) {
        if(files.length > 0) {
            const file = files[0];
            const ext = file.name.split('.').pop().toLowerCase();
            const validExts = Object.keys(formats[currentMode]);
            if (!validExts.includes(ext) && !(currentMode === 'doc' && ['jpeg','png'].includes(ext))) {
                showError(`Format salah! Tab ini hanya menerima: ${validExts.join(', ')}`); return;
            }
            if (validExts.includes(ext)) { inputFormat.value = ext; updateOutputOptions(); }
            currentFile = file; filenameSpan.innerText = file.name;
            dropZone.style.display = 'none'; filePreview.style.display = 'flex'; convertBtn.disabled = false; errorMsg.style.display = 'none';
        }
    }

    urlInput.addEventListener('input', (e) => convertBtn.disabled = e.target.value.length <= 5);
    inputFormat.addEventListener('change', updateOutputOptions);
    outputFormat.addEventListener('change', updateInstruction);
    fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); });
    });
    dropZone.addEventListener('dragover', () => dropZone.classList.add('dragover'));
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
        dropZone.classList.remove('dragover'); handleFiles(e.dataTransfer.files);
    });

    convertBtn.addEventListener('click', async () => {
        convertBtn.disabled = true; btnText.style.display = 'none'; loader.style.display = 'block'; errorMsg.style.display = 'none';
        const formData = new FormData();
        if (currentMode === 'html') { formData.append('url', urlInput.value); formData.append('target_format', 'pdf'); }
        else { formData.append('file', currentFile); formData.append('target_format', outputFormat.value); }

        try {
            const response = await fetch('/api/convert', { method: 'POST', body: formData });
            if(response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const finalName = (currentMode === 'html') ? "website_convert.pdf" : currentFile.name.replace(/\.[^/.]+$/, "") + '.' + outputFormat.value;
                currentDownloadUrl = url; currentDownloadName = finalName;
                btnText.innerText = "Selesai"; loader.style.display = 'none'; convertBtn.style.display = 'none'; resultContainer.style.display = 'block';
                saveHistory(currentMode === 'html' ? urlInput.value : currentFile.name, finalName, currentMode.toUpperCase(), url);
            } else { throw new Error((await response.json()).error || "Gagal menghubungi server"); }
        } catch (error) {
            console.error(error); btnText.style.display = 'block'; btnText.innerText = "Coba Lagi"; loader.style.display = 'none'; convertBtn.disabled = false; convertBtn.style.display = 'flex'; showError(error.message);
        }
    });

    if(downloadResultBtn) {
        downloadResultBtn.addEventListener('click', () => {
            if(currentDownloadUrl) { const a = document.createElement('a'); a.href = currentDownloadUrl; a.download = currentDownloadName; document.body.appendChild(a); a.click(); a.remove(); }
        });
    }

    document.addEventListener('mousemove', (e) => {
        const eyes = document.querySelectorAll('.eye');
        eyes.forEach(eye => {
            const rect = eye.getBoundingClientRect();
            const angle = Math.atan2(e.clientY - (rect.top + rect.height/2), e.clientX - (rect.left + rect.width/2)) * (180 / Math.PI);
            const pupil = eye.querySelector('.pupil'); if(pupil) pupil.style.transform = `rotate(${angle}deg) translateX(12px)`;
        });
    });

    function loadHistory() {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || []; historyList.innerHTML = '';
        if (history.length === 0) { historyList.innerHTML = '<li class="history-item empty-msg">Belum ada riwayat.</li>'; return; }
        history.slice().reverse().forEach(item => {
            const displayName = item.fileName.length > 25 ? item.fileName.substring(0,25)+'...' : item.fileName;
            const li = document.createElement('li'); li.className = 'history-item';
            li.innerHTML = `<div class="history-info"><div class="history-date">${item.date}</div><span class="history-name" title="${item.fileName}">${displayName}</span><span class="history-badge">${item.type}</span></div><a href="${item.fileUrl}" download="${item.downloadName}" class="btn-download-mini"><i class="fa-solid fa-download"></i></a>`;
            historyList.appendChild(li);
        });
    }
    function saveHistory(fileName, downloadName, type, fileUrl) {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || []; const now = new Date();
        history.push({ fileName, downloadName, type, date: now.toLocaleDateString(), fileUrl });
        if (history.length > 5) history.shift(); localStorage.setItem('convertHistory', JSON.stringify(history)); loadHistory();
    }

    switchTab('doc'); loadHistory();
});
