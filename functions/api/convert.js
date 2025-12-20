/**
 * Backend Cloudflare Pages - Universal Converter (Final Version)
 * Fitur: 
 * 1. Support Doc, Image, Audio, HTML
 * 2. Audio: MP3 <-> WAV <-> M4A
 * 3. Image: JPG <-> PNG (Direct), Image -> Doc (Bridge)
 * 4. Excel: Limited to PDF, DOCX, CSV
 * 5. Error Handler: Fix HTML Errors & Fake Size Errors
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1. ROTASI API KEY (Agar kuota awet)
    const rawKeys = env.CLOUDMERSIVE_API_KEY; 
    if (!rawKeys) return new Response(JSON.stringify({ error: 'Server Error: API Key belum dipasang.' }), { status: 500 });
    
    const apiKeys = rawKeys.split(',').map(k => k.trim());
    const API_KEY = apiKeys[Math.floor(Math.random() * apiKeys.length)];

    // 2. AMBIL DATA REQUEST
    const formData = await request.formData();
    const file = formData.get('file');
    const urlInput = formData.get('url');
    const targetFormat = formData.get('target_format');

    // --- MODE LINK (WEB TO PDF) ---
    if (urlInput) {
        const cmResponse = await fetch("https://api.cloudmersive.com/convert/web/url/to/pdf", {
            method: 'POST',
            headers: { 'Apikey': API_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ "Url": urlInput })
        });
        
        if (!cmResponse.ok) {
            const errText = await cmResponse.text();
            if (errText.trim().startsWith("<")) throw new Error("Gagal: URL tidak valid atau ditolak server.");
            throw new Error("Gagal convert Link.");
        }

        const resultBlob = await cmResponse.blob();
        return new Response(resultBlob, { 
            status: 200, 
            headers: { 'Content-Disposition': `attachment; filename="web_convert.pdf"`, 'Content-Type': 'application/pdf' } 
        });
    }

    // --- MODE FILE ---
    if (!file || !targetFormat) return new Response(JSON.stringify({ error: 'File tidak terbaca.' }), { status: 400 });

    let inputExt = file.name.split('.').pop().toLowerCase();
    
    // Normalisasi Ekstensi
    if (inputExt === 'jpeg' || inputExt === 'jpe' || inputExt === 'peg') inputExt = 'jpg';
    if (inputExt === 'mp4') inputExt = 'm4a'; // Kadang audio m4a terdeteksi mp4

    // FUNGSI UTAMA CALL API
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
            
            // Error Handling Spesifik
            if (res.status === 404) throw new Error("Gagal: Format konversi ini belum didukung server (404).");
            if (res.status === 413) throw new Error("File terlalu besar (Limit Cloudmersive Free ~5MB).");
            // Cek jika error berupa HTML
            if (errText.trim().startsWith("<") || errText.includes("<!DOCTYPE")) {
                throw new Error(`Gagal: Server menolak file (Status: ${res.status}). Coba file lain.`);
            }
            throw new Error(`API Gagal: ${errText.substring(0, 100)}`); 
        }
        return await res.blob();
    }

    // === AUDIO LOGIC (MP3, WAV, M4A) ===
    if (['mp3','wav','m4a'].includes(inputExt)) {
        let url = "";
        if (targetFormat === 'wav') url = "https://api.cloudmersive.com/video/convert/to/wav";
        else if (targetFormat === 'mp3') url = "https://api.cloudmersive.com/video/convert/to/mp3";
        else if (targetFormat === 'm4a') url = "https://api.cloudmersive.com/video/convert/to/m4a";
        else return new Response(JSON.stringify({ error: "Format audio tujuan tidak didukung." }), { status: 400 });

        const resBlob = await callCloudmersive(url, file);
        return new Response(resBlob, { status: 200, headers: { 'Content-Disposition': `attachment; filename="audio.${targetFormat}"` } });
    }

    // === DOKUMEN & GAMBAR ===
    let finalBlob = null;

    const directRoutes = {
        // DOKUMEN
        'pdf->docx': "https://api.cloudmersive.com/convert/pdf/to/docx",
        'pdf->pptx': "https://api.cloudmersive.com/convert/pdf/to/pptx",
        'pdf->xlsx': "https://api.cloudmersive.com/convert/pdf/to/xlsx",
        'pdf->txt':  "https://api.cloudmersive.com/convert/pdf/to/txt",
        'docx->pdf': "https://api.cloudmersive.com/convert/docx/to/pdf",
        'pptx->pdf': "https://api.cloudmersive.com/convert/pptx/to/pdf",
        'xlsx->pdf': "https://api.cloudmersive.com/convert/xlsx/to/pdf",
        'csv->pdf':  "https://api.cloudmersive.com/convert/csv/to/pdf",
        'xlsx->csv': "https://api.cloudmersive.com/convert/xlsx/to/csv",
        'csv->xlsx': "https://api.cloudmersive.com/convert/csv/to/xlsx",
        
        // GAMBAR TO PDF (Autodetect lebih aman)
        'jpg->pdf': "https://api.cloudmersive.com/convert/autodetect/to/pdf",
        'png->pdf': "https://api.cloudmersive.com/convert/autodetect/to/pdf",

        // GAMBAR TO GAMBAR
        'jpg->png': "https://api.cloudmersive.com/convert/image/convert/to/png",
        'png->jpg': "https://api.cloudmersive.com/convert/image/convert/to/jpg"
    };

    const routeKey = `${inputExt}->${targetFormat}`;

    if (directRoutes[routeKey]) {
        // Jalur Langsung
        finalBlob = await callCloudmersive(directRoutes[routeKey], file);
    } 
    else {
        // Jalur Transit (Bridge via PDF)
        const toPdfKey = `${inputExt}->pdf`;
        const fromPdfKey = `pdf->${targetFormat}`;

        if (directRoutes[toPdfKey] && directRoutes[fromPdfKey]) {
            try {
                const pdfBlob = await callCloudmersive(directRoutes[toPdfKey], file);
                const tempPdf = new File([pdfBlob], "bridge.pdf", { type: "application/pdf" });
                finalBlob = await callCloudmersive(directRoutes[fromPdfKey], tempPdf);
            } catch (e) {
                throw new Error(`Gagal saat proses konversi bertahap: ${e.message}`);
            }
        } else {
            return new Response(JSON.stringify({ error: `Konversi ${inputExt} ke ${targetFormat} tidak didukung.` }), { status: 400 });
        }
    }

    const outputFilename = file.name.replace(/\.[^/.]+$/, "") + "." + targetFormat;
    return new Response(finalBlob, {
        status: 200,
        headers: { 'Content-Disposition': `attachment; filename="${outputFilename}"` }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
