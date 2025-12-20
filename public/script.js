document.addEventListener('DOMContentLoaded', () => {
    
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
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    
    // Tabs
    const tabDoc = document.getElementById('tabDoc');
    const tabImage = document.getElementById('tabImage');
    const tabAudio = document.getElementById('tabAudio');
    const tabHtml = document.getElementById('tabHtml');

    let currentFile = null;
    let currentDownloadUrl = null;
    let currentMode = 'doc';

    // DATA FORMAT
    const docTargets = [
        ['pdf', 'PDF (.pdf)'],
        ['docx', 'Word (.docx)'],
        ['pptx', 'PowerPoint (.pptx)'],
        ['xlsx', 'Excel (.xlsx)'],
        ['txt', 'Text File (.txt)']
    ];
    const imgTargets = [
        ['png', 'PNG Image (.png)'],
        ['jpg', 'JPG Image (.jpg)'],
        ['pdf', 'PDF Document (.pdf)'],
        ['docx', 'Word Document (.docx)']
    ];

    const formats = {
        doc: {
            pdf:  { name: 'PDF (.pdf)', targets: docTargets.filter(t => t[0] !== 'pdf') },
            docx: { name: 'Word (.docx)', targets: docTargets.filter(t => t[0] !== 'docx') },
            pptx: { name: 'PowerPoint (.pptx)', targets: docTargets.filter(t => t[0] !== 'pptx') },
            xlsx: { name: 'Excel (.xlsx)', targets: [['pdf', 'PDF'], ['docx', 'Word'], ['csv', 'CSV']] },
            csv:  { name: 'CSV (.csv)', targets: [['pdf', 'PDF'], ['xlsx', 'Excel']] }
        },
        image: {
            jpg:  { name: 'JPG (.jpg)', targets: imgTargets.filter(t => t[0] !== 'jpg') },
            jpeg: { name: 'JPEG (.jpeg)', targets: imgTargets.filter(t => t[0] !== 'jpg') },
            png:  { name: 'PNG (.png)', targets: imgTargets.filter(t => t[0] !== 'png') }
        },
        audio: {
            mp3: { name: 'MP3 (.mp3)', targets: [['wav', 'WAV'], ['m4a', 'M4A']] },
            wav: { name: 'WAV (.wav)', targets: [['mp3', 'MP3'], ['m4a', 'M4A']] },
            m4a: { name: 'M4A (.m4a)', targets: [['mp3', 'MP3'], ['wav', 'WAV']] }
        },
        html: { link: { name: 'Website URL', targets: [['pdf', 'PDF Document']] } }
    };

    // Paste Handler
    document.addEventListener('paste', (e) => {
        if (currentMode === 'html') return; 
        if (e.clipboardData && e.clipboardData.files.length > 0) {
            e.preventDefault();
            handleFiles(e.clipboardData.files);
        }
    });

    // Tab Logic
    window.switchTab = function(mode) {
        currentMode = mode;
        [tabDoc, tabImage, tabAudio, tabHtml].forEach(t => t.classList.remove('active'));
        if(mode === 'doc') tabDoc.classList.add('active');
        if(mode === 'image') tabImage.classList.add('active');
        if(mode === 'audio') tabAudio.classList.add('active');
        if(mode === 'html') tabHtml.classList.add('active');

        dropZone.style.display = (mode === 'html') ? 'none' : 'block';
        urlInputContainer.style.display = (mode === 'html') ? 'block' : 'none';
        inputFormatGroup.style.display = (mode === 'html') ? 'none' : 'flex';
        
        mainTitle.innerText = mode === 'html' ? "Web ke PDF" : `Konversi ${mode.charAt(0).toUpperCase() + mode.slice(1)}`;
        
        resetFile(); populateInputOptions();
    };

    function populateInputOptions() {
        inputFormat.innerHTML = '';
        if (currentMode === 'html') { updateOutputOptions(); return; }
        for (const [key, value] of Object.entries(formats[currentMode])) {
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
            fileInput.accept = `.${inputFormat.value}`;
            if(inputFormat.value === 'jpg') fileInput.accept += ',.jpeg,.jpe';
        }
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
            if (ext === 'jpe' || ext === 'peg') ext = 'jpg';
            if (currentMode === 'audio' && ext === 'mp4') { /* allow */ }
            else if (!Object.keys(formats[currentMode]).includes(ext)) {
                showError(`Format .${ext} salah tempat. Coba tab lain.`); return;
            }

            // Sync Dropdown
            if(Object.keys(formats[currentMode]).includes(ext)) {
                inputFormat.value = (ext === 'jpeg') ? 'jpg' : ext;
                updateOutputOptions();
            } else if (currentMode === 'audio' && ext === 'mp4') {
                inputFormat.value = 'm4a'; updateOutputOptions();
            }

            // Batas 5MB (Hanya Validasi Frontend)
            if (file.size > 5 * 1024 * 1024) {
                showError(`File terlalu besar (${(file.size/1024/1024).toFixed(2)} MB). Maksimal 5 MB.`);
                return;
            }

            currentFile = file; filenameSpan.innerText = file.name;
            dropZone.style.display = 'none'; filePreview.style.display = 'flex'; convertBtn.disabled = false; errorMsg.style.display = 'none';
        }
    }

    function showError(msg) {
        errorMsg.innerText = msg; errorMsg.style.display = 'block'; 
        if(uploadStatus) uploadStatus.style.display = 'none';
    }

    // Event Listeners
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

    // Main Convert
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
                currentDownloadUrl = url;
                
                btnText.innerText = "Selesai"; loader.style.display = 'none'; convertBtn.style.display = 'none'; resultContainer.style.display = 'block';
                saveHistory(currentMode === 'html' ? urlInput.value : currentFile.name, finalName, currentMode.toUpperCase(), url);
            } else { 
                const errData = await response.json();
                throw new Error(errData.error || "Gagal menghubungi server"); 
            }
        } catch (error) {
            console.error(error); 
            btnText.style.display = 'block'; btnText.innerText = "Coba Lagi"; 
            loader.style.display = 'none'; convertBtn.disabled = false; convertBtn.style.display = 'flex'; 
            showError(error.message);
        }
    });

    if(downloadResultBtn) {
        downloadResultBtn.addEventListener('click', () => {
            if(currentDownloadUrl) { const a = document.createElement('a'); a.href = currentDownloadUrl; a.download = 'result_' + Math.floor(Math.random()*1000) + '.' + outputFormat.value; document.body.appendChild(a); a.click(); a.remove(); }
        });
    }

    if(clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', () => {
            if(confirm('Hapus semua riwayat?')) { localStorage.removeItem('convertHistory'); loadHistory(); }
        });
    }

    function loadHistory() {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || []; historyList.innerHTML = '';
        if (history.length === 0) { historyList.innerHTML = '<li class="history-item empty-msg">Belum ada riwayat.</li>'; return; }
        history.slice().reverse().forEach(item => {
            const li = document.createElement('li'); li.className = 'history-item';
            li.innerHTML = `<div class="history-info"><div class="history-date">${item.date}</div><span class="history-name">${item.fileName.substring(0,25)}...</span><span class="history-badge">${item.type}</span></div><a href="${item.fileUrl}" download="${item.downloadName}" class="btn-download-mini"><i class="fa-solid fa-download"></i></a>`;
            historyList.appendChild(li);
        });
    }
    function saveHistory(fileName, downloadName, type, fileUrl) {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
        history.push({ fileName, downloadName, type, date: new Date().toLocaleDateString(), fileUrl });
        if (history.length > 5) history.shift(); localStorage.setItem('convertHistory', JSON.stringify(history)); loadHistory();
    }
    
    // Eyes
    document.addEventListener('mousemove', (e) => {
        document.querySelectorAll('.eye').forEach(eye => {
            const rect = eye.getBoundingClientRect();
            const angle = Math.atan2(e.clientY - (rect.top + rect.height/2), e.clientX - (rect.left + rect.width/2)) * (180 / Math.PI);
            const pupil = eye.querySelector('.pupil'); if(pupil) pupil.style.transform = `rotate(${angle}deg) translateX(12px)`;
        });
    });

    switchTab('doc'); loadHistory();
});
