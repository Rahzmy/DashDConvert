/**
 * Backend Cloudflare Pages - Universal Converter
 * Fitur: 
 * 1. Support Word, Excel, PPT, PDF, Audio, Speech, HTML
 * 2. Cross-Convert via PDF Bridge
 * 3. UPDATE: Image to Image & Image to Docx
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // --- 1. AMBIL API KEY (ROTATION) ---
    const rawKeys = env.CLOUDMERSIVE_API_KEY; 
    if (!rawKeys) return new Response(JSON.stringify({ error: 'Server Error: API Key belum dipasang.' }), { status: 500 });
    
    const apiKeys = rawKeys.split(',').map(k => k.trim());
    const API_KEY = apiKeys[Math.floor(Math.random() * apiKeys.length)];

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

    // Fungsi Pembantu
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
            if(res.status === 413 || errText.toLowerCase().includes("size")) throw new Error("File terlalu besar (Limit 5MB).");
            throw new Error(`API Gagal: ${errText}`);
        }
        return await res.blob();
    }

    // === A. AUDIO & SPEECH ===
    if (['mp3','wav','m4a'].includes(inputExt)) {
        if (targetFormat === 'txt') {
            const cmData = new FormData();
            cmData.append('speechFile', file);
            const res = await fetch("https://api.cloudmersive.com/speech/recognize/file", {
                method: 'POST', headers: { 'Apikey': API_KEY }, body: cmData
            });
            if (!res.ok) throw new Error("Gagal mengenali suara.");
            const json = await res.json();
            return new Response(json.TextResult || "Hening.", { status: 200, headers: { 'Content-Disposition': `attachment; filename="${file.name}.txt"` } });
        }
        let url = targetFormat === 'wav' ? "https://api.cloudmersive.com/video/convert/to/wav" : "https://api.cloudmersive.com/video/convert/to/mp3";
        const resBlob = await callCloudmersive(url, file);
        return new Response(resBlob, { status: 200, headers: { 'Content-Disposition': `attachment; filename="audio.${targetFormat}"` } });
    }

    // === B. DOKUMEN & GAMBAR ===
    let finalBlob = null;

    // Daftar Rute Langsung
    const directRoutes = {
        // PDF Source
        'pdf->docx': "https://api.cloudmersive.com/convert/pdf/to/docx",
        'pdf->pptx': "https://api.cloudmersive.com/convert/pdf/to/pptx",
        'pdf->xlsx': "https://api.cloudmersive.com/convert/pdf/to/xlsx",
        'pdf->txt':  "https://api.cloudmersive.com/convert/pdf/to/txt",

        // To PDF
        'docx->pdf': "https://api.cloudmersive.com/convert/docx/to/pdf",
        'pptx->pdf': "https://api.cloudmersive.com/convert/pptx/to/pdf",
        'xlsx->pdf': "https://api.cloudmersive.com/convert/xlsx/to/pdf",
        'csv->pdf':  "https://api.cloudmersive.com/convert/csv/to/pdf",
        
        // Image to PDF
        'jpg->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",
        'jpeg->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",
        'png->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",

        // Excel Special
        'xlsx->csv': "https://api.cloudmersive.com/convert/xlsx/to/csv",
        'csv->xlsx': "https://api.cloudmersive.com/convert/csv/to/xlsx",

        // IMAGE TO IMAGE (NEW)
        'jpg->png': "https://api.cloudmersive.com/convert/image/to/png",
        'jpeg->png': "https://api.cloudmersive.com/convert/image/to/png",
        'png->jpg': "https://api.cloudmersive.com/convert/image/to/jpg"
    };

    const routeKey = `${inputExt}->${targetFormat}`;

    if (directRoutes[routeKey]) {
        // JALUR LANGSUNG
        finalBlob = await callCloudmersive(directRoutes[routeKey], file);
    } 
    else {
        // JALUR TRANSIT (PDF Bridge)
        // Ini otomatis menangani JPG -> DOCX (karena jpg->pdf ada, dan pdf->docx ada)
        const toPdfKey = `${inputExt}->pdf`;
        const fromPdfKey = `pdf->${targetFormat}`;

        if (directRoutes[toPdfKey] && directRoutes[fromPdfKey]) {
            const pdfBlob = await callCloudmersive(directRoutes[toPdfKey], file);
            const tempPdf = new File([pdfBlob], "bridge.pdf", { type: "application/pdf" });
            finalBlob = await callCloudmersive(directRoutes[fromPdfKey], tempPdf);
        } else {
            return new Response(JSON.stringify({ error: `Konversi ${inputExt} ke ${targetFormat} tidak didukung.` }), { status: 400 });
        }
    }

    // Kirim Hasil
    const outputFilename = file.name.replace(/\.[^/.]+$/, "") + "." + targetFormat;
    return new Response(finalBlob, {
        status: 200,
        headers: { 'Content-Disposition': `attachment; filename="${outputFilename}"` }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
