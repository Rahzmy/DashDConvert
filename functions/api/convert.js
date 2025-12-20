/**
 * Backend Cloudflare Pages - Integrasi Cloudmersive
 * Fitur: Doc, Audio, HTML to PDF, dan Speech-to-Text
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const API_KEY = env.CLOUDMERSIVE_API_KEY;
    if (!API_KEY) {
      return new Response(JSON.stringify({ error: 'Server Error: API Key Cloudmersive belum dipasang.' }), { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const urlInput = formData.get('url');
    const targetFormat = formData.get('target_format');

    // --- 1. MODE LINK (HTML TO PDF) ---
    if (urlInput) {
        const cmResponse = await fetch("https://api.cloudmersive.com/convert/web/url/to/pdf", {
            method: 'POST',
            headers: { 'Apikey': API_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ "Url": urlInput })
        });
        if (!cmResponse.ok) throw new Error("Gagal mengonversi Link.");
        const resultBlob = await cmResponse.blob();
        const safeName = urlInput.replace(/[^a-z0-9]/gi, '_').substring(0, 20);
        return new Response(resultBlob, { 
            status: 200, 
            headers: { 'Content-Disposition': `attachment; filename="web_${safeName}.pdf"`, 'Content-Type': 'application/pdf' } 
        });
    }

    // --- 2. MODE FILE (DOC, AUDIO, SPEECH) ---
    if (!file || !targetFormat) {
        return new Response(JSON.stringify({ error: 'File tidak terbaca.' }), { status: 400 });
    }

    const inputExt = file.name.split('.').pop().toLowerCase();
    
    // -- SPECIAL CASE: SPEECH TO TEXT --
    if (['mp3','wav','m4a'].includes(inputExt) && targetFormat === 'txt') {
        const cmFormData = new FormData();
        cmFormData.append('speechFile', file);

        const speechResponse = await fetch("https://api.cloudmersive.com/speech/recognize/file", {
            method: 'POST',
            headers: { 'Apikey': API_KEY },
            body: cmFormData
        });

        if (!speechResponse.ok) throw new Error("Gagal mengenali suara.");
        
        // API ini mengembalikan JSON, kita ubah jadi file TXT
        const jsonResult = await speechResponse.json();
        const textResult = jsonResult.TextResult || "Suara tidak terdeteksi.";

        return new Response(textResult, {
            status: 200,
            headers: {
                'Content-Disposition': `attachment; filename="${file.name.replace(/\.[^/.]+$/, "")}.txt"`,
                'Content-Type': 'text/plain'
            }
        });
    }

    // -- NORMAL CONVERSION --
    let apiUrl = "";
    
    // Doc Mapping
    if (inputExt === 'pdf' && targetFormat === 'docx') apiUrl = "https://api.cloudmersive.com/convert/pdf/to/docx";
    else if (inputExt === 'pdf' && targetFormat === 'pptx') apiUrl = "https://api.cloudmersive.com/convert/pdf/to/pptx";
    else if (inputExt === 'docx' && targetFormat === 'pdf') apiUrl = "https://api.cloudmersive.com/convert/docx/to/pdf";
    else if (inputExt === 'pptx' && targetFormat === 'pdf') apiUrl = "https://api.cloudmersive.com/convert/pptx/to/pdf";
    else if (['jpg','jpeg','png'].includes(inputExt) && targetFormat === 'pdf') apiUrl = "https://api.cloudmersive.com/convert/image/to/pdf";
    
    // Audio Conversion
    else if (['mp3','wav','m4a'].includes(inputExt)) {
        if (targetFormat === 'wav') apiUrl = "https://api.cloudmersive.com/video/convert/to/wav";
        else if (targetFormat === 'mp3') apiUrl = "https://api.cloudmersive.com/video/convert/to/mp3";
    } 
    else {
        return new Response(JSON.stringify({ error: `Format .${inputExt} ke .${targetFormat} belum didukung.` }), { status: 400 });
    }

    const cmFormData = new FormData();
    cmFormData.append('inputFile', file);

    const cmResponse = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Apikey': API_KEY },
        body: cmFormData
    });

    if (!cmResponse.ok) throw new Error("Gagal memproses file di Cloudmersive.");

    const resultBlob = await cmResponse.blob();
    const outputFilename = file.name.replace(/\.[^/.]+$/, "") + "." + targetFormat;
    
    return new Response(resultBlob, { 
        status: 200, 
        headers: { 'Content-Disposition': `attachment; filename="${outputFilename}"` } 
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
