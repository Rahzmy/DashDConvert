/**
 * Backend Cloudflare Pages - Universal Converter
 * Fitur: 
 * 1. Support Doc, Image, Audio, HTML
 * 2. FIX: Perbaikan pesan error "File Terlalu Besar" palsu
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const rawKeys = env.CLOUDMERSIVE_API_KEY; 
    if (!rawKeys) return new Response(JSON.stringify({ error: 'Server Error: API Key belum dipasang.' }), { status: 500 });
    
    const apiKeys = rawKeys.split(',').map(k => k.trim());
    const API_KEY = apiKeys[Math.floor(Math.random() * apiKeys.length)];

    const formData = await request.formData();
    const file = formData.get('file');
    const urlInput = formData.get('url');
    const targetFormat = formData.get('target_format');

    // MODE LINK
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

    // MODE FILE
    if (!file || !targetFormat) return new Response(JSON.stringify({ error: 'File tidak terbaca.' }), { status: 400 });

    let inputExt = file.name.split('.').pop().toLowerCase();
    if (inputExt === 'jpe' || inputExt === 'peg') inputExt = 'jpg';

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
            
            // FIX: Hanya anggap kegedean jika status HTTP 413 (Payload Too Large)
            if(res.status === 413) {
                throw new Error("File terlalu besar (Limit Cloudmersive Free ~5MB).");
            }
            
            // Selain itu, tampilkan error aslinya agar tidak bingung
            // Contoh error asli: "Invalid file format", "Input data is null", dll.
            throw new Error(`Gagal: ${errText.substring(0, 100)}...`); 
        }
        return await res.blob();
    }

    // AUDIO LOGIC
    if (['mp3','wav','m4a'].includes(inputExt)) {
        let url = "";
        if (targetFormat === 'wav') url = "https://api.cloudmersive.com/video/convert/to/wav";
        else if (targetFormat === 'mp3') url = "https://api.cloudmersive.com/video/convert/to/mp3";
        else return new Response(JSON.stringify({ error: "Format audio tujuan tidak didukung." }), { status: 400 });
        const resBlob = await callCloudmersive(url, file);
        return new Response(resBlob, { status: 200, headers: { 'Content-Disposition': `attachment; filename="audio.${targetFormat}"` } });
    }

    // DOKUMEN & GAMBAR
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
        
        'jpg->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",
        'jpeg->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",
        'png->pdf': "https://api.cloudmersive.com/convert/image/to/pdf",

        'xlsx->csv': "https://api.cloudmersive.com/convert/xlsx/to/csv",
        'csv->xlsx': "https://api.cloudmersive.com/convert/csv/to/xlsx",

        'jpg->png': "https://api.cloudmersive.com/convert/image/to/png",
        'jpeg->png': "https://api.cloudmersive.com/convert/image/to/png",
        'png->jpg': "https://api.cloudmersive.com/convert/image/to/jpg"
    };

    const routeKey = `${inputExt}->${targetFormat}`;

    if (directRoutes[routeKey]) {
        finalBlob = await callCloudmersive(directRoutes[routeKey], file);
    } 
    else {
        // Bridge Logic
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

    const outputFilename = file.name.replace(/\.[^/.]+$/, "") + "." + targetFormat;
    return new Response(finalBlob, {
        status: 200,
        headers: { 'Content-Disposition': `attachment; filename="${outputFilename}"` }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
