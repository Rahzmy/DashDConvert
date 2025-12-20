document.addEventListener('DOMContentLoaded', () => {
    
    // --- DOM ELEMENTS ---
    const inputFormat = document.getElementById('inputFormat');
    const outputFormat = document.getElementById('outputFormat');
    const inputFormatGroup = document.getElementById('inputFormatGroup'); // Group dropdown
    const fileInput = document.getElementById('fileInput');
    const dropZone = document.getElementById('drop-zone');
    const urlInputContainer = document.getElementById('urlInputContainer'); // Container URL
    const urlInput = document.getElementById('urlInput'); // Input Text URL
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

    // Tab Buttons
    const tabDoc = document.getElementById('tabDoc');
    const tabAudio = document.getElementById('tabAudio');
    const tabHtml = document.getElementById('tabHtml');

    let currentFile = null;
    let currentDownloadUrl = null;
    let currentDownloadName = null;
    let currentMode = 'doc'; // 'doc', 'audio', 'html'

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
        html: {
            // HTML mode tidak butuh input format, hanya output
            link: { name: 'Link Website (URL)', targets: [['pdf', 'PDF Document (.pdf)']] }
        }
    };

    // --- FUNGSI GANTI TAB ---
    window.switchTab = function(mode) {
        currentMode = mode;
        
        // Reset Style Tab
        tabDoc.classList.remove('active');
        tabAudio.classList.remove('active');
        tabHtml.classList.remove('active');

        // Reset UI Area
        dropZone.style.display = 'none';
        urlInputContainer.style.display = 'none';
        inputFormatGroup.style.display = 'flex'; // Default muncul

        if(mode === 'doc') {
            tabDoc.classList.add('active');
            mainTitle.innerText = "Konversi Dokumen";
            dropZone.style.display = 'block';
        } else if (mode === 'audio') {
            tabAudio.classList.add('active');
            mainTitle.innerText = "Konversi Audio";
            dropZone.style.display = 'block';
        } else if (mode === 'html') {
            tabHtml.classList.add('active');
            mainTitle.innerText = "Web ke PDF";
            urlInputContainer.style.display = 'block';
            inputFormatGroup.style.display = 'none'; // Sembunyikan input format karena pasti Link
        }

        resetFile();
        populateInputOptions();
    };

    // --- LOGIC DROPDOWN ---
    function populateInputOptions() {
        inputFormat.innerHTML = '';
        const currentFormats = formats[currentMode];
        
        // Jika mode HTML, otomatis set value tanpa loop
        if (currentMode === 'html') {
            updateOutputOptions(); // Langsung update output
            return; 
        }

        for (const [key, value] of Object.entries(currentFormats)) {
            const opt = document.createElement('option');
            opt.value = key;
            opt.innerText = value.name;
            inputFormat.appendChild(opt);
        }
        updateOutputOptions();
    }

    function updateOutputOptions() {
        outputFormat.innerHTML = '';
        let targets = [];

        if (currentMode === 'html') {
            targets = formats.html.link.targets;
        } else {
            const inVal = inputFormat.value;
            if (formats[currentMode][inVal]) {
                targets = formats[currentMode][inVal].targets;
            }
        }

        targets.forEach(target => {
            const opt = document.createElement('option');
            opt.value = target[0];
            opt.innerText = target[1];
            outputFormat.appendChild(opt);
        });
        updateInstruction();
    }

    function updateInstruction() {
        if (currentMode === 'html') {
            instructionText.innerText = "Masukkan Link Website, kami ubah jadi PDF.";
        } else {
            instructionText.innerText = `Upload .${inputFormat.value} untuk diubah ke .${outputFormat.value}`;
            fileInput.accept = `.${inputFormat.value}`;
        }
        fileInput.value = ''; 
    }

    // --- HANDLE FILES & URL ---
    window.resetFile = function() {
        currentFile = null;
        urlInput.value = ''; // Reset text
        filePreview.style.display = 'none';
        convertBtn.disabled = true;
        convertBtn.style.display = 'flex';
        errorMsg.style.display = 'none';
        if(uploadStatus) uploadStatus.style.display = 'none';
        if(resultContainer) resultContainer.style.display = 'none';

        // Kembalikan tampilan Dropzone jika bukan HTML
        if (currentMode !== 'html') dropZone.style.display = 'block';
    }

    function handleFiles(files) {
        if(files.length > 0) {
            const file = files[0];
            const ext = file.name.split('.').pop().toLowerCase();
            
            // Validasi
            const validExts = Object.keys(formats[currentMode]);
            if (!validExts.includes(ext) && !(currentMode === 'doc' && ['jpeg','png'].includes(ext))) {
                showError(`Format salah! Tab ini hanya menerima: ${validExts.join(', ')}`);
                return;
            }

            if (validExts.includes(ext)) {
                inputFormat.value = ext;
                updateOutputOptions();
            }

            currentFile = file;
            filenameSpan.innerText = file.name;
            
            dropZone.style.display = 'none';
            filePreview.style.display = 'flex';
            convertBtn.disabled = false;
            errorMsg.style.display = 'none';
        }
    }

    // Validasi URL Input (Aktifkan tombol convert kalau ada teks)
    urlInput.addEventListener('input', (e) => {
        if(e.target.value.length > 5) {
            convertBtn.disabled = false;
        } else {
            convertBtn.disabled = true;
        }
    });

    function showError(msg) {
        errorMsg.innerText = msg;
        errorMsg.style.display = 'block';
    }

    // --- EVENT LISTENERS ---
    inputFormat.addEventListener('change', updateOutputOptions);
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

    // --- KONVERSI UTAMA ---
    convertBtn.addEventListener('click', async () => {
        // Cek syarat
        if (currentMode !== 'html' && !currentFile) return;
        if (currentMode === 'html' && urlInput.value.length < 5) return;

        convertBtn.disabled = true;
        btnText.style.display = 'none';
        loader.style.display = 'block';
        errorMsg.style.display = 'none';

        const formData = new FormData();
        
        // Logika Pengiriman Data
        if (currentMode === 'html') {
            // Kirim URL
            formData.append('url', urlInput.value);
            formData.append('target_format', 'pdf');
        } else {
            // Kirim File
            formData.append('file', currentFile);
            formData.append('target_format', outputFormat.value);
        }

        try {
            const response = await fetch('/api/convert', { method: 'POST', body: formData });

            if(response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                
                let finalName = "result";
                if (currentMode === 'html') {
                    // Ambil nama dari header atau default
                    finalName = "website_convert.pdf";
                } else {
                    finalName = currentFile.name.replace(/\.[^/.]+$/, "") + '.' + outputFormat.value;
                }
                
                currentDownloadUrl = url;
                currentDownloadName = finalName;

                btnText.innerText = "Selesai"; 
                loader.style.display = 'none';
                convertBtn.style.display = 'none'; 
                if(resultContainer) resultContainer.style.display = 'block';

                const logName = currentMode === 'html' ? urlInput.value : currentFile.name;
                saveHistory(logName, finalName, currentMode.toUpperCase(), url);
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

    // Download Button
    if(downloadResultBtn) {
        downloadResultBtn.addEventListener('click', () => {
            if(currentDownloadUrl) {
                const a = document.createElement('a');
                a.href = currentDownloadUrl;
                a.download = currentDownloadName;
                document.body.appendChild(a);
                a.click();
                a.remove();
            }
        });
    }

    // Mata & History (Sama)
    document.addEventListener('mousemove', (e) => {
        const eyes = document.querySelectorAll('.eye');
        eyes.forEach(eye => {
            const rect = eye.getBoundingClientRect();
            const angle = Math.atan2(e.clientY - (rect.top + rect.height/2), e.clientX - (rect.left + rect.width/2)) * (180 / Math.PI);
            const pupil = eye.querySelector('.pupil');
            if(pupil) pupil.style.transform = `rotate(${angle}deg) translateX(12px)`;
        });
    });

    function loadHistory() {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
        historyList.innerHTML = '';
        if (history.length === 0) { historyList.innerHTML = '<li class="history-item empty-msg">Belum ada riwayat.</li>'; return; }
        history.slice().reverse().forEach(item => {
            const li = document.createElement('li');
            li.className = 'history-item';
            // Limit text panjang untuk URL
            const displayName = item.fileName.length > 25 ? item.fileName.substring(0,25)+'...' : item.fileName;
            
            li.innerHTML = `<div class="history-info"><div class="history-date">${item.date}</div><span class="history-name" title="${item.fileName}">${displayName}</span><span class="history-badge">${item.type}</span></div><a href="${item.fileUrl}" download="${item.downloadName}" class="btn-download-mini"><i class="fa-solid fa-download"></i></a>`;
            historyList.appendChild(li);
        });
    }

    function saveHistory(fileName, downloadName, type, fileUrl) {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
        const now = new Date();
        history.push({ fileName, downloadName, type, date: now.toLocaleDateString(), fileUrl });
        if (history.length > 5) history.shift();
        localStorage.setItem('convertHistory', JSON.stringify(history));
        loadHistory();
    }

    // INIT
    switchTab('doc'); 
    loadHistory();
});
