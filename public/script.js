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

    const tabDoc = document.getElementById('tabDoc');
    const tabImage = document.getElementById('tabImage');
    const tabHtml = document.getElementById('tabHtml');

    let currentFile = null;
    let currentDownloadUrl = null;
    let currentFinalFilename = 'converted_file';
    let currentMode = 'doc';

    const MAX_FILE_SIZE_MB = 25; // Limit baru jauh lebih besar

    // DATA FORMAT LENGKAP
    const docTargets = [
        ['pdf', 'PDF (.pdf)'],
        ['docx', 'Word (.docx)'],
        ['pptx', 'PowerPoint (.pptx)'],
        ['xlsx', 'Excel (.xlsx)'],
        ['txt', 'Text File (.txt)']
    ];

    const imgTargets = [
        ['png', 'PNG Image (.png) - Instan'],
        ['jpg', 'JPG Image (.jpg) - Instan'],
        ['webp', 'WebP Image (.webp) - Instan'],
        ['pdf', 'PDF Document (.pdf)'],
        ['docx', 'Word Document (.docx)']
    ];

    const formats = {
        doc: {
            pdf:  { name: 'PDF (.pdf)', targets: docTargets.filter(t => t[0] !== 'pdf') },
            docx: { name: 'Word (.docx)', targets: [['pdf', 'PDF (.pdf)'], ['txt', 'Text (.txt)']] },
            pptx: { name: 'PowerPoint (.pptx)', targets: [['pdf', 'PDF (.pdf)']] },
            xlsx: { name: 'Excel (.xlsx)', targets: [['pdf', 'PDF (.pdf)'], ['csv', 'CSV (.csv)']] },
            csv:  { name: 'CSV (.csv)', targets: [['xlsx', 'Excel (.xlsx)'], ['pdf', 'PDF (.pdf)']] },
            txt:  { name: 'Text (.txt)', targets: [['pdf', 'PDF (.pdf)'], ['docx', 'Word (.docx)']] }
        },
        image: {
            jpg:  { name: 'JPG (.jpg)', targets: imgTargets.filter(t => t[0] !== 'jpg') },
            jpeg: { name: 'JPEG (.jpeg)', targets: imgTargets.filter(t => t[0] !== 'jpg') },
            png:  { name: 'PNG (.png)', targets: imgTargets.filter(t => t[0] !== 'png') },
            webp: { name: 'WebP (.webp)', targets: imgTargets.filter(t => t[0] !== 'webp') }
        },
        html: {
            link: { name: 'Website URL', targets: [['pdf', 'PDF Document']] }
        }
    };

    // Paste Handler (Ctrl+V)
    document.addEventListener('paste', (e) => {
        if (currentMode === 'html') return;
        if (e.clipboardData && e.clipboardData.files.length > 0) {
            e.preventDefault();
            handleFiles(e.clipboardData.files);
        }
    });

    // Tab Switcher
    window.switchTab = function(mode) {
        currentMode = mode;
        [tabDoc, tabImage, tabHtml].forEach(t => t.classList.remove('active'));

        if (mode === 'doc') tabDoc.classList.add('active');
        if (mode === 'image') tabImage.classList.add('active');
        if (mode === 'html') tabHtml.classList.add('active');

        dropZone.style.display = (mode === 'html') ? 'none' : 'block';
        urlInputContainer.style.display = (mode === 'html') ? 'block' : 'none';
        inputFormatGroup.style.display = (mode === 'html') ? 'none' : 'flex';

        const titles = { doc: 'Konversi Dokumen', image: 'Konversi Gambar', html: 'Web ke PDF' };
        mainTitle.innerText = titles[mode];

        resetFile();
        populateInputOptions();
    };

    function populateInputOptions() {
        inputFormat.innerHTML = '';
        if (currentMode === 'html') {
            updateOutputOptions();
            return;
        }
        for (const [key, value] of Object.entries(formats[currentMode])) {
            if (key === 'jpeg') continue; // Hindari duplikat opsi JPG/JPEG di dropdown
            const opt = document.createElement('option');
            opt.value = key;
            opt.innerText = value.name;
            inputFormat.appendChild(opt);
        }
        updateOutputOptions();
    }

    function updateOutputOptions() {
        outputFormat.innerHTML = '';
        const targets = (currentMode === 'html')
            ? formats.html.link.targets
            : formats[currentMode][inputFormat.value]?.targets || [];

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
            instructionText.innerText = "Tempel Link Website, kami ubah jadi PDF.";
        } else {
            instructionText.innerText = `Upload .${inputFormat.value} untuk diubah ke .${outputFormat.value}`;
            fileInput.accept = `.${inputFormat.value}`;
            if (inputFormat.value === 'jpg') fileInput.accept += ',.jpeg,.jpe';
        }
        fileInput.value = '';
    }

    window.resetFile = function() {
        currentFile = null;
        urlInput.value = '';
        filePreview.style.display = 'none';
        convertBtn.disabled = true;
        convertBtn.style.display = 'flex';
        btnText.style.display = 'block';
        btnText.innerText = 'Konversi Sekarang';
        loader.style.display = 'none';
        errorMsg.style.display = 'none';
        uploadStatus.style.display = 'none';
        resultContainer.style.display = 'none';
        if (currentMode !== 'html') dropZone.style.display = 'block';
    };

    function handleFiles(files) {
        if (files.length === 0) return;
        const file = files[0];
        let ext = file.name.split('.').pop().toLowerCase();
        if (['jpe', 'peg'].includes(ext)) ext = 'jpg';

        if (!Object.keys(formats[currentMode]).includes(ext)) {
            showError(`Format .${ext} tidak didukung di tab ini. Pindahkan tab yang sesuai.`);
            return;
        }

        // Otomatis sesuaikan dropdown format asal
        inputFormat.value = (ext === 'jpeg') ? 'jpg' : ext;
        updateOutputOptions();

        if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
            showError(`File terlalu besar (${(file.size / 1024 / 1024).toFixed(2)} MB). Maksimal ${MAX_FILE_SIZE_MB} MB.`);
            return;
        }

        currentFile = file;
        filenameSpan.innerText = file.name;
        dropZone.style.display = 'none';
        filePreview.style.display = 'flex';
        convertBtn.disabled = false;
        errorMsg.style.display = 'none';
    }

    function showError(msg) {
        errorMsg.innerText = msg;
        errorMsg.style.display = 'block';
        if (uploadStatus) uploadStatus.style.display = 'none';
    }

    // Event Listeners
    urlInput.addEventListener('input', (e) => {
        convertBtn.disabled = !e.target.value.trim().startsWith('http');
    });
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

    // ==========================================
    // KONVERSI GAMBAR CLIENT-SIDE (0 KUOTA API)
    // ==========================================
    function convertImageLocally(file, targetExt) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');

                    // Jika target JPG, beri background putih agar transparansi PNG tidak jadi hitam
                    if (targetExt === 'jpg') {
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                    }

                    ctx.drawImage(img, 0, 0);
                    const mimeMap = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
                    canvas.toBlob((blob) => {
                        if (blob) resolve(blob);
                        else reject(new Error('Gagal memproses gambar di browser.'));
                    }, mimeMap[targetExt], 0.92);
                };
                img.onerror = () => reject(new Error('File gambar rusak atau tidak terbaca.'));
                img.src = event.target.result;
            };
            reader.onerror = () => reject(new Error('Gagal membaca file lokal.'));
            reader.readAsDataURL(file);
        });
    }

    // ==========================================
    // EKSEKUSI KONVERSI UTAMA
    // ==========================================
    convertBtn.addEventListener('click', async () => {
        convertBtn.disabled = true;
        btnText.style.display = 'none';
        loader.style.display = 'block';
        errorMsg.style.display = 'none';

        const targetExt = outputFormat.value;

        try {
            let resultBlob = null;

            // Cek apakah konversi gambar antar-gambar (bisa diproses instan di browser)
            const isLocalImageConvert = currentMode === 'image' && ['png', 'jpg', 'webp'].includes(targetExt);

            if (isLocalImageConvert) {
                resultBlob = await convertImageLocally(currentFile, targetExt);
            } else {
                // Kirim ke Backend ConvertAPI
                const formData = new FormData();
                if (currentMode === 'html') {
                    formData.append('url', urlInput.value.trim());
                    formData.append('target_format', 'pdf');
                } else {
                    formData.append('file', currentFile);
                    formData.append('target_format', targetExt);
                }

                const response = await fetch('/api/convert', { method: 'POST', body: formData });
                if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    throw new Error(errData.error || `Server Error (${response.status})`);
                }
                resultBlob = await response.blob();
            }

            // Siapkan hasil download
            if (currentDownloadUrl) URL.revokeObjectURL(currentDownloadUrl);
            currentDownloadUrl = window.URL.createObjectURL(resultBlob);
            currentFinalFilename = (currentMode === 'html')
                ? 'website_convert.pdf'
                : currentFile.name.replace(/\.[^/.]+$/, '') + '.' + targetExt;

            loader.style.display = 'none';
            convertBtn.style.display = 'none';
            resultContainer.style.display = 'block';

            saveHistory(
                currentMode === 'html' ? urlInput.value.trim() : currentFile.name,
                currentFinalFilename,
                currentMode.toUpperCase(),
                currentDownloadUrl
            );

        } catch (error) {
            console.error(error);
            btnText.style.display = 'block';
            btnText.innerText = 'Coba Lagi';
            loader.style.display = 'none';
            convertBtn.disabled = false;
            convertBtn.style.display = 'flex';
            showError(error.message);
        }
    });

    if (downloadResultBtn) {
        downloadResultBtn.addEventListener('click', () => {
            if (!currentDownloadUrl) return;
            const a = document.createElement('a');
            a.href = currentDownloadUrl;
            a.download = currentFinalFilename;
            document.body.appendChild(a);
            a.click();
            a.remove();
        });
    }

    if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', () => {
            if (confirm('Hapus semua riwayat?')) {
                localStorage.removeItem('convertHistory');
                loadHistory();
            }
        });
    }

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
            li.innerHTML = `
                <div class="history-info">
                    <div class="history-date">${item.date}</div>
                    <span class="history-name" title="${item.fileName}">${item.fileName}</span>
                    <span class="history-badge">${item.type}</span>
                </div>
                <a href="${item.fileUrl}" download="${item.downloadName}" class="btn-download-mini" title="Download">
                    <i class="fa-solid fa-download"></i>
                </a>`;
            historyList.appendChild(li);
        });
    }

    function saveHistory(fileName, downloadName, type, fileUrl) {
        const history = JSON.parse(localStorage.getItem('convertHistory')) || [];
        history.push({ fileName, downloadName, type, date: new Date().toLocaleDateString('id-ID'), fileUrl });
        if (history.length > 5) history.shift();
        localStorage.setItem('convertHistory', JSON.stringify(history));
        loadHistory();
    }

    // Animasi Mata
    document.addEventListener('mousemove', (e) => {
        document.querySelectorAll('.eye').forEach(eye => {
            const rect = eye.getBoundingClientRect();
            const angle = Math.atan2(
                e.clientY - (rect.top + rect.height / 2),
                e.clientX - (rect.left + rect.width / 2)
            ) * (180 / Math.PI);
            const pupil = eye.querySelector('.pupil');
            if (pupil) pupil.style.transform = `rotate(${angle}deg) translateX(12px)`;
        });
    });

    switchTab('doc');
    loadHistory();
});
