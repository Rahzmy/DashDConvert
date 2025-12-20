document.addEventListener('DOMContentLoaded', () => {
    
    // --- DOM ELEMENTS ---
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
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    
    // TABS
    const tabDoc = document.getElementById('tabDoc');
    const tabImage = document.getElementById('tabImage'); // NEW TAB
    const tabAudio = document.getElementById('tabAudio');
    const tabHtml = document.getElementById('tabHtml');

    let currentFile = null;
    let currentDownloadUrl = null;
    let currentDownloadName = null;
    let currentMode = 'doc';

    // --- DATA FORMAT ---
    
    // Helper: Target Universal Doc
    const docTargets = [
        ['pdf', 'PDF (.pdf)'],
        ['docx', 'Word (.docx)'],
        ['pptx', 'PowerPoint (.pptx)'],
        ['xlsx', 'Excel (.xlsx)'],
        ['txt', 'Text File (.txt)']
    ];

    // Helper: Target untuk Gambar (Bisa ke sesama gambar + PDF/Doc)
    const imgCommonTargets = [
        ['png', 'PNG Image (.png)'],
        ['jpg', 'JPG Image (.jpg)'],
        ['pdf', 'PDF Document (.pdf)'],
        ['docx', 'Word Document (.docx)']
    ];

    const formats = {
        // TAB DOKUMEN (Tanpa Gambar)
        doc: {
            pdf:  { name: 'PDF Document (.pdf)', targets: docTargets.filter(t => t[0] !== 'pdf') },
            docx: { name: 'Word Document (.docx)', targets: docTargets.filter(t => t[0] !== 'docx') },
            pptx: { name: 'PowerPoint (.pptx)', targets: docTargets.filter(t => t[0] !== 'pptx') },
            xlsx: { name: 'Excel Spreadsheet (.xlsx)', targets: [['pdf', 'PDF (.pdf)'], ['docx', 'Word (.docx)'], ['csv', 'CSV (.csv)']] },
            csv:  { name: 'CSV File (.csv)', targets: [['pdf', 'PDF (.pdf)'], ['xlsx', 'Excel (.xlsx)']] }
        },
        
        // TAB IMAGE (BARU: Khusus Gambar)
        image: {
            jpg:  { name: 'JPG Image (.jpg)', targets: imgCommonTargets.filter(t => t[0] !== 'jpg') },
            jpeg: { name: 'JPEG Image (.jpeg)', targets: imgCommonTargets.filter(t => t[0] !== 'jpg') },
            png:  { name: 'PNG Image (.png)', targets: imgCommonTargets.filter(t => t[0] !== 'png') }
        },

        // TAB AUDIO
        audio: {
            mp3: { name: 'MP3 Audio (.mp3)', targets: [['wav', 'WAV (.wav)']] },
            wav: { name: 'WAV Audio (.wav)', targets: [['mp3', 'MP3 (.mp3)']] },
            m4a: { name: 'M4A Audio (.m4a)', targets: [['mp3', 'MP3 (.mp3)'], ['wav', 'WAV (.wav)']] }
        },

        // TAB HTML
        html: { link: { name: 'Link Website (URL)', targets: [['pdf', 'PDF Document (.pdf)']] } }
    };

    // --- PASTE HANDLER ---
    document.addEventListener('paste', (e) => {
        if (currentMode === 'html') return; 
        if (e.clipboardData && e.clipboardData.files.length > 0) {
            e.preventDefault();
            handleFiles(e.clipboardData.files);
        }
    });

    // --- TAB LOGIC ---
    window.switchTab = function(mode) {
        currentMode = mode;
        
        // Reset Active Class
        tabDoc.classList.remove('active');
        tabImage.classList.remove('active');
        tabAudio.classList.remove('active');
        tabHtml.classList.remove('active');
        
        // Reset UI
        dropZone.style.display = 'none';
        urlInputContainer.style.display = 'none';
        inputFormatGroup.style.display = 'flex'; 

        // Activate Selected Tab
        if(mode === 'doc') {
            tabDoc.classList.add('active'); 
            mainTitle.innerText = "Konversi Dokumen"; 
            dropZone.style.display = 'block';
        } else if (mode === 'image') {
            tabImage.classList.add('active'); 
            mainTitle.innerText = "Konversi Gambar"; 
            dropZone.style.display = 'block';
        } else if (mode === 'audio') {
            tabAudio.classList.add('active'); 
            mainTitle.innerText = "Konversi Audio"; 
            dropZone.style.display = 'block';
        } else if (mode === 'html') {
            tabHtml.classList.add('active'); 
            mainTitle.innerText = "Web ke PDF"; 
            urlInputContainer.style.display = 'block'; 
            inputFormatGroup.style.display = 'none';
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
        if (currentMode === 'html') {
            instructionText.innerText = "Tempel Link Website, kami ubah jadi PDF.";
        } else {
            instructionText.innerText = `Upload .${inputFormat.value} untuk diubah ke .${outputFormat.value}`;
        }
        
        // Update accept attribute
        fileInput.accept = (currentMode !== 'html') ? `.${inputFormat.value}` : '*';
        
        // Special case: Allow aliases
        if (inputFormat.value === 'jpg') fileInput.accept += ',.jpeg,.jpe';
        if (inputFormat.value === 'jpeg') fileInput.accept += ',.jpg,.jpe';
        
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
            let ext = file.name.split('.').pop().toLowerCase();
            
            // Normalize Extensions (jpe/peg -> jpg)
            if (ext === 'jpe' || ext === 'peg') ext = 'jpg';

            const validExts = Object.keys(formats[currentMode]);

            // VALIDASI UKURAN 5MB
            const maxSizeMB = 5; 
            if (file.size > maxSizeMB * 1024 * 1024) {
                showError(`File terlalu besar (${(file.size/1024/1024).toFixed(2)} MB). Maksimal 5 MB.`);
                return;
            }

            // Cek apakah ekstensi ada di tab aktif
            if (!validExts.includes(ext)) {
                // Auto-switch tab pintar (Fitur Bonus)
                // Jika user upload gambar di tab doc, kita arahkan, tapi untuk sekarang kita tolak saja agar sesuai request "pisah tab".
                showError(`Format .${ext} tidak didukung di tab ${currentMode.toUpperCase()}. Coba pindah tab.`); 
                return;
            }

            if (validExts.includes(ext)) { 
                // Jika formatnya jpeg tapi dropdown jpg, atau sebaliknya, sesuaikan
                if (ext === 'jpeg' && !formats[currentMode]['jpeg']) inputFormat.value = 'jpg';
                else inputFormat.value = ext; 
                
                updateOutputOptions(); 
            }
            
            currentFile = file; filenameSpan.innerText = file.name;
            dropZone.style.display = 'none'; filePreview.style.display = 'flex'; convertBtn.disabled = false; errorMsg.style.display = 'none';
        }
    }

    function showError(msg) {
        errorMsg.innerText = msg; errorMsg.style.display = 'block'; if(uploadStatus) uploadStatus.style.display = 'none';
    }

    // --- EVENT LISTENERS ---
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

    // --- MAIN CONVERT ---
    convertBtn.addEventListener('click', async () => {
        convertBtn.disabled = true; btnText.style.display = 'none'; loader.style.display = 'block'; errorMsg.style.display = 'none';
        const formData = new FormData();
        if (currentMode === 'html') { formData.append('url', urlInput.value); formData.append('target_format', 'pdf'); }
        else { formData.append('file', currentFile); formData.append('target_format', outputFormat.value); }

        try {
            const response = await fetch('/api/convert', { method: 'POST', body: formData });
            if(response.ok) {
                const contentType = response.headers.get("content-type");
                let blob;
                if(contentType && contentType.includes("text/plain")) {
                   const text = await response.text();
                   blob = new Blob([text], { type: 'text/plain' });
                } else {
                   blob = await response.blob();
                }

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

    if(clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', () => {
            if(confirm('Hapus semua riwayat?')) {
                localStorage.removeItem('convertHistory');
                loadHistory();
            }
        });
    }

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

    document.addEventListener('mousemove', (e) => {
        const eyes = document.querySelectorAll('.eye');
        eyes.forEach(eye => {
            const rect = eye.getBoundingClientRect();
            const angle = Math.atan2(e.clientY - (rect.top + rect.height/2), e.clientX - (rect.left + rect.width/2)) * (180 / Math.PI);
            const pupil = eye.querySelector('.pupil'); if(pupil) pupil.style.transform = `rotate(${angle}deg) translateX(12px)`;
        });
    });

    switchTab('doc'); loadHistory();
});
