/**
 * Backend Cloudflare Pages - Integrasi Cloudmersive
 * Provider: Cloudmersive Document Conversion API
 * Flow: Direct Upload -> Direct Response (Synchronous)
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1. Ambil API Key Cloudmersive
    const API_KEY = env.CLOUDMERSIVE_API_KEY;
    if (!API_KEY) {
      return new Response(JSON.stringify({ error: 'Server Error: API Key Cloudmersive belum dipasang.' }), {
        status: 500, headers: { 'Content-Type': 'application/json' }
      });
    }

    // 2. Ambil File dari Frontend
    const formData = await request.formData();
    const file = formData.get('file');
    const targetFormat = formData.get('target_format');

    if (!file || !targetFormat) {
      return new Response(JSON.stringify({ error: 'File atau format tujuan tidak terbaca.' }), {
        status: 400, headers: { 'Content-Type': 'application/json' }
      });
    }

    // 3. Tentukan URL Endpoint Cloudmersive
    // Cloudmersive punya URL beda-beda untuk setiap konversi
    let apiUrl = "";
    const inputExt = file.name.split('.').pop().toLowerCase();

    // Mapping Logika (Input -> Output)
    if (inputExt === 'pdf' && targetFormat === 'docx') {
        apiUrl = "https://api.cloudmersive.com/convert/pdf/to/docx";
    } else if (inputExt === 'pdf' && targetFormat === 'pptx') {
        apiUrl = "https://api.cloudmersive.com/convert/pdf/to/pptx";
    } else if (inputExt === 'docx' && targetFormat === 'pdf') {
        apiUrl = "https://api.cloudmersive.com/convert/docx/to/pdf";
    } else if (inputExt === 'pptx' && targetFormat === 'pdf') {
        apiUrl = "https://api.cloudmersive.com/convert/pptx/to/pdf";
    } else if (inputExt === 'jpg' && targetFormat === 'pdf') {
        // Khusus Gambar ke PDF
        apiUrl = "https://api.cloudmersive.com/convert/image/to/pdf"; 
    } else {
        // Jika format belum didukung di script ini
        return new Response(JSON.stringify({ error: `Maaf, konversi dari .${inputExt} ke .${targetFormat} belum didukung oleh backend ini.` }), {
            status: 400, headers: { 'Content-Type': 'application/json' }
        });
    }

    // 4. Siapkan Data untuk Dikirim ke Cloudmersive
    // Cloudmersive mewajibkan nama fieldnya 'inputFile'
    const cmFormData = new FormData();
    cmFormData.append('inputFile', file);

    // 5. Kirim Request (Fetch)
    const cmResponse = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'Apikey': API_KEY
        },
        body: cmFormData
    });

    if (!cmResponse.ok) {
        // Jika gagal, coba baca pesan errornya
        const errText = await cmResponse.text();
        throw new Error("Cloudmersive Error: " + errText);
    }

    // 6. Kembalikan Hasil File ke User
    // Karena Cloudmersive langsung membalas dengan file, kita langsung stream ke user
    const resultBlob = await cmResponse.blob();
    
    // Tentukan nama file hasil
    const outputFilename = file.name.replace(/\.[^/.]+$/, "") + "." + targetFormat;

    const headers = new Headers();
    headers.set('Content-Disposition', `attachment; filename="${outputFilename}"`);
    headers.set('Content-Type', resultBlob.type);

    return new Response(resultBlob, {
        status: 200,
        headers: headers
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
