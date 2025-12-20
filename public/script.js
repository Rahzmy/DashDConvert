/**
 * Backend Cloudflare Pages - Universal Converter (No Audio)
 * Fitur: 
 * 1. Support Doc (Word, Excel, PPT, PDF, TXT, CSV)
 * 2. Support Image (JPG, PNG)
 * 3. Support HTML Link
 * 4. HAPUS: Fitur Audio sepenuhnya
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1. API KEY ROTATION
    const rawKeys = env.CLOUDMERSIVE_API_KEY; 
    if (!rawKeys) return new Response(JSON.stringify({ error: 'Server Error: API Key belum dipasang.' }), { status: 500 });
    
    const apiKeys = rawKeys.split(',').map(k => k.trim());
    const API_KEY = apiKeys[Math.floor(Math.random() * apiKeys.length)];

    // 2. DATA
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
            if (errText.trim().startsWith("<")) throw new Error("Gagal: URL tidak valid.");
            throw new Error(`Link Gagal: ${errText}`);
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
    
    // Normalisasi Gambar
    if (inputExt === 'jpeg' || inputExt === 'jpe' || inputExt === 'peg') inputExt = 'jpg';

    // FUNGSI CALL API
    async function callCloudmersive(apiUrl, inputFile) {
        const cmData = new FormData();
        cmData.append('inputFile', inputFile, inputFile.name);
        
        const res = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Apikey': API_KEY },
            body: cmData
        });
        
        if (!res.ok) {
            const errText = await res.text();
            if (res.status === 413) throw new Error("File melebihi batas Cloudmersive (Max 4-5MB).");
            if (res.status === 404) throw new Error("Format konversi ini tidak didukung server.");
            if (errText.trim().startsWith("<")) throw new Error(`Server Error (${res.status}). Coba file lain.`);
            throw new Error(`API: ${errText.substring(0, 150)}`); 
        }
        return await res.blob();
    }

    // === DOKUMEN & GAMBAR ===
    let finalBlob = null;
    const directRoutes = {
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
        'jpg->pdf': "https://api.cloudmersive.com/convert/autodetect/to/pdf",
        'png->pdf': "https://api.cloudmersive.com/convert/autodetect/to/pdf",
        'jpg->png': "https://api.cloudmersive.com/convert/image/convert/to/png",
        'png->jpg': "https://api.cloudmersive.com/convert/image/convert/to/jpg"
    };

    const routeKey = `${inputExt}->${targetFormat}`;

    if (directRoutes[routeKey]) {
        // Jalur Langsung
        finalBlob = await callCloudmersive(directRoutes[routeKey], file);
    } 
    else {
        // Bridge Logic (via PDF)
        const toPdfKey = `${inputExt}->pdf`;
        const fromPdfKey = `pdf->${targetFormat}`;

        if (directRoutes[toPdfKey] && directRoutes[fromPdfKey]) {
            try {
                const pdfBlob = await callCloudmersive(directRoutes[toPdfKey], file);
                const tempPdf = new File([pdfBlob], "bridge.pdf", { type: "application/pdf" });
                finalBlob = await callCloudmersive(directRoutes[fromPdfKey], tempPdf);
            } catch (e) {
                throw new Error(`Gagal konversi bertahap: ${e.message}`);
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
