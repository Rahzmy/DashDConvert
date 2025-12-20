/**
 * Backend Cloudflare Pages - Universal Converter (Single Key)
 * Fitur: 
 * 1. Support Word, Excel, PPT, PDF, Audio, Speech, HTML
 * 2. Cross-Convert (Word <-> PPT <-> Excel) via PDF Bridge
 * 3. Smart Error Reporting
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // --- 1. AMBIL API KEY ---
    // Pastikan Variable CLOUDMERSIVE_API_KEY sudah diisi di Dashboard Cloudflare
    const API_KEY = env.CLOUDMERSIVE_API_KEY;

    if (!API_KEY) {
        return new Response(JSON.stringify({ error: 'Server Error: API Key belum dipasang.' }), { status: 500 });
    }

    // --- 2. AMBIL DATA ---
    const formData = await request.formData();
    const file = formData.get('file');
    const urlInput = formData.get('url');
    const targetFormat = formData.get('target_format');

    // --- 3. MODE LINK (WEB TO PDF) ---
    if (urlInput) {
        const cmResponse = await fetch("https://api.cloudmersive.com/convert/web/url/to/pdf", {
            method: 'POST',
            headers: { 'Apikey': API_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ "Url": urlInput })
        });
        if (!cmResponse.ok) throw new Error("Gagal convert Link.");
        const resultBlob = await cmResponse.blob();
        return new Response(resultBlob, { 
            status: 200, 
            headers: { 'Content-Disposition': `attachment; filename="web_convert.pdf"`, 'Content-Type': 'application/pdf' } 
        });
    }

    // --- 4. MODE FILE ---
    if (!file || !targetFormat) return new Response(JSON.stringify({ error: 'File tidak terbaca.' }), { status: 400 });

    const inputExt = file.name.split('.').pop().toLowerCase();

    // Fungsi Pembantu: Panggil API Cloudmersive
    async function callCloudmersive(apiUrl, inputFile) {
        const cmData = new FormData();
        cmData.append('inputFile', inputFile);
        const res = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Apikey': API_KEY },
            body: cmData
        });
        
        if (!res.ok) {
            const errText = await res.text();
            // Cek error umum Cloudmersive
            if(res.status === 413 || errText.toLowerCase().includes("size")) {
                throw new Error("File terlalu besar (Limit Cloudmersive Free ~5MB).");
            }
            throw new Error(`API Gagal: ${errText}`);
        }
        return await res.blob();
    }

    // === A. AUDIO & SPEECH LOGIC ===
    if (['mp3','wav','m4a'].includes(inputExt)) {
        if (targetFormat === 'txt') { // Speech to Text
            const cmData = new FormData();
            cmData.append('speechFile', file);
            const res = await fetch("https://api.cloudmersive.com/speech/recognize/file", {
                method: 'POST', headers: { 'Apikey': API_KEY }, body: cmData
            });
            if (!res.ok) throw new Error("Gagal mengenali suara / File audio terlalu besar.");
            const json = await res.json();
            return new Response(json.TextResult || "Suara hening/tidak terdeteksi.", { status: 200, headers: { 'Content-Disposition': `attachment; filename="${file.name}.txt"` } });
        }
        // Audio to Audio
        let url = targetFormat === 'wav' ? "https://api.cloudmersive.com/video/convert/to/wav" : "https://api.cloudmersive.com/video/convert/to/mp3";
        const resBlob = await callCloudmersive(url, file);
        return new Response(resBlob, { status: 200, headers: { 'Content-Disposition': `attachment; filename="audio.${targetFormat}"` } });
    }

    // === B. DOKUMEN UNIVERSAL (ANY TO ANY) ===
    let finalBlob = null;

    // Daftar Rute Langsung (Direct - Hemat 1 Token)
    const directRoutes = {
        // Source: PDF
        'pdf->docx': "https://api.cloudmersive.com/convert/pdf/to/docx",
        'pdf->pptx': "https://api.cloudmersive.com/convert/pdf/to/pptx",
        'pdf->xlsx': "https://api.cloudmersive.com/convert/pdf/to/xlsx",
        'pdf->txt':  "https://api.cloudmersive.com/convert/pdf/to/txt",

        // Source: DOCX/PPTX/XLSX to PDF
        'docx->pdf': "https://api.cloudmersive.com/convert/docx/to/pdf",
        'pptx->pdf': "https://api.cloudmersive.com/convert/pptx/to/pdf",
        'xlsx->pdf': "https://api.cloudmersive.com/convert/xlsx/to/pdf",
        'csv->pdf':  "https://api.cloudmersive.com/convert/csv/to/pdf",

        // Source: Images to PDF
        'jpg->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",
        'jpeg->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",
        'png->pdf': "https://api.cloudmersive.com/convert/image/to/pdf"
    };

    const routeKey = `${inputExt}->${targetFormat}`;

    if (directRoutes[routeKey]) {
        // JALUR LANGSUNG
        finalBlob = await callCloudmersive(directRoutes[routeKey], file);
    } 
    else {
        // JALUR TRANSIT / BRIDGE (Word -> PPT, Excel -> Word, dll)
        // Logika: Input -> PDF -> Output
        
        const toPdfKey = `${inputExt}->pdf`;
        const fromPdfKey = `pdf->${targetFormat}`;

        // Cek apakah kedua rute (ke PDF dan dari PDF) tersedia
        if (directRoutes[toPdfKey] && directRoutes[fromPdfKey]) {
            // Langkah 1: Ubah ke PDF
            const pdfBlob = await callCloudmersive(directRoutes[toPdfKey], file);
            
            // Langkah 2: Ubah PDF tersebut ke Target Akhir
            // Bungkus blob PDF agar bisa dikirim ulang
            const tempPdf = new File([pdfBlob], "bridge.pdf", { type: "application/pdf" });
            finalBlob = await callCloudmersive(directRoutes[fromPdfKey], tempPdf);
        } else {
            return new Response(JSON.stringify({ error: `Maaf, konversi ${inputExt} ke ${targetFormat} tidak didukung.` }), { status: 400 });
        }
    }

    // Kirim Hasil Akhir
    const outputFilename = file.name.replace(/\.[^/.]+$/, "") + "." + targetFormat;
    return new Response(finalBlob, {
        status: 200,
        headers: { 'Content-Disposition': `attachment; filename="${outputFilename}"` }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
