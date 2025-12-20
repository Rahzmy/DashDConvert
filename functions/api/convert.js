/**
 * Backend Cloudflare Pages - Integrasi Cloudmersive (Doc, Audio & HTML/URL)
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const API_KEY = env.CLOUDMERSIVE_API_KEY;
    if (!API_KEY) {
      return new Response(JSON.stringify({ error: 'Server Error: API Key Cloudmersive belum dipasang.' }), { status: 500 });
    }

    // Ambil Data dari Frontend
    const formData = await request.formData();
    const file = formData.get('file'); // Bisa null jika mode URL
    const urlInput = formData.get('url'); // Input baru untuk Link
    const targetFormat = formData.get('target_format');

    // --- LOGIKA 1: KONVERSI LINK/HTML KE PDF ---
    if (urlInput) {
        // API Cloudmersive untuk URL butuh Body JSON, bukan FormData
        const cmResponse = await fetch("https://api.cloudmersive.com/convert/web/url/to/pdf", {
            method: 'POST',
            headers: { 
                'Apikey': API_KEY,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ "Url": urlInput })
        });

        if (!cmResponse.ok) throw new Error("Gagal mengonversi Link. Pastikan URL valid dan dapat diakses publik.");

        const resultBlob = await cmResponse.blob();
        const headers = new Headers();
        // Nama file otomatis diambil dari domain atau default
        const safeName = urlInput.replace(/[^a-z0-9]/gi, '_').substring(0, 20);
        headers.set('Content-Disposition', `attachment; filename="web_${safeName}.pdf"`);
        headers.set('Content-Type', 'application/pdf');

        return new Response(resultBlob, { status: 200, headers: headers });
    }

    // --- LOGIKA 2: KONVERSI FILE (DOKUMEN & AUDIO) ---
    if (!file || !targetFormat) {
        return new Response(JSON.stringify({ error: 'File atau URL tidak terbaca.' }), { status: 400 });
    }

    let apiUrl = "";
    const inputExt = file.name.split('.').pop().toLowerCase();

    // Mapping Dokumen
    if (inputExt === 'pdf' && targetFormat === 'docx') apiUrl = "https://api.cloudmersive.com/convert/pdf/to/docx";
    else if (inputExt === 'pdf' && targetFormat === 'pptx') apiUrl = "https://api.cloudmersive.com/convert/pdf/to/pptx";
    else if (inputExt === 'docx' && targetFormat === 'pdf') apiUrl = "https://api.cloudmersive.com/convert/docx/to/pdf";
    else if (inputExt === 'pptx' && targetFormat === 'pdf') apiUrl = "https://api.cloudmersive.com/convert/pptx/to/pdf";
    else if (['jpg','jpeg','png'].includes(inputExt) && targetFormat === 'pdf') apiUrl = "https://api.cloudmersive.com/convert/image/to/pdf";
    
    // Mapping Audio
    else if (['mp3','wav','m4a'].includes(inputExt)) {
        if (targetFormat === 'wav') apiUrl = "https://api.cloudmersive.com/video/convert/to/wav";
        else if (targetFormat === 'mp3') apiUrl = "https://api.cloudmersive.com/video/convert/to/mp3";
    } 
    else {
        return new Response(JSON.stringify({ error: `Format .${inputExt} ke .${targetFormat} belum didukung.` }), { status: 400 });
    }

    // Kirim File ke Cloudmersive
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
    const headers = new Headers();
    headers.set('Content-Disposition', `attachment; filename="${outputFilename}"`);
    headers.set('Content-Type', resultBlob.type);

    return new Response(resultBlob, { status: 200, headers: headers });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
