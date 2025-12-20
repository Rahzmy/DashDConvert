/**
 * Backend Cloudflare Pages - Integrasi CloudConvert
 * Flow: Create Job -> Upload File -> Wait (Polling) -> Download Result
 * Perbaikan: Menghapus "engine: office" agar lebih fleksibel (Smart Select)
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1. Cek API Key
    const API_KEY = env.CLOUDCONVERT_API_KEY;
    if (!API_KEY) {
      return new Response(JSON.stringify({ error: 'Server Error: API Key belum dipasang di Settings Cloudflare.' }), {
        status: 500, headers: { 'Content-Type': 'application/json' }
      });
    }

    // 2. Ambil Data dari Frontend
    const formData = await request.formData();
    const file = formData.get('file');
    const targetFormat = formData.get('target_format');

    if (!file || !targetFormat) {
      return new Response(JSON.stringify({ error: 'File atau format tujuan tidak terbaca.' }), {
        status: 400, headers: { 'Content-Type': 'application/json' }
      });
    }

    // 3. Siapkan Job CloudConvert
    // Kita membuat rantai tugas: Import (Upload) -> Convert -> Export (URL)
    const jobPayload = {
        "tasks": {
            "import-file": {
                "operation": "import/upload"
            },
            "convert-file": {
                "operation": "convert",
                "input": ["import-file"],
                "output_format": targetFormat
                // "engine": "office"  <-- KITA HAPUS BARIS INI AGAR TIDAK ERROR
            },
            "export-file": {
                "operation": "export/url",
                "input": ["convert-file"],
                "inline": false,
                "archive_multiple_files": true // Zip otomatis jika hasil > 1 file
            }
        }
    };

    // 4. Request Pembuatan Job ke CloudConvert
    const createJobReq = await fetch('https://api.cloudconvert.com/v2/jobs', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + API_KEY,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(jobPayload)
    });

    const jobData = await createJobReq.json();
    if (!createJobReq.ok) {
        throw new Error("Gagal membuat Job CloudConvert: " + (jobData.message || "Unknown Error"));
    }

    // 5. Dapat URL Upload, Sekarang Upload File User ke sana
    const uploadTask = jobData.data.tasks.find(t => t.name === 'import-file');
    const uploadUrl = uploadTask.result.form.url;
    const uploadParams = uploadTask.result.form.parameters;

    const uploadFormData = new FormData();
    // Masukkan parameter wajib dari CloudConvert
    for (const key in uploadParams) {
        uploadFormData.append(key, uploadParams[key]);
    }
    // Masukkan file user
    uploadFormData.append('file', file);

    const uploadReq = await fetch(uploadUrl, {
        method: 'POST',
        body: uploadFormData
    });

    if (!uploadReq.ok) throw new Error("Gagal mengupload file ke server CloudConvert.");

    // 6. Polling: Tunggu sampai konversi selesai
    // Kita cek status setiap 1 detik
    const jobId = jobData.data.id;
    let finalUrl = null;
    let resultFileName = `converted.${targetFormat}`;

    // Coba cek maksimal 30 kali (30 detik)
    for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 1000)); // Sleep 1 detik

        const statusReq = await fetch(`https://api.cloudconvert.com/v2/jobs/${jobId}`, {
            headers: { 'Authorization': 'Bearer ' + API_KEY }
        });
        const statusData = await statusReq.json();
        const jobStatus = statusData.data.status;

        if (jobStatus === 'finished') {
            // Sukses! Ambil URL download
            const exportTask = statusData.data.tasks.find(t => t.name === 'export-file');
            if (exportTask && exportTask.result && exportTask.result.files) {
                finalUrl = exportTask.result.files[0].url;
                resultFileName = exportTask.result.files[0].filename;
            }
            break;
        } else if (jobStatus === 'error') {
            // Kita coba ambil pesan error detail jika ada
            throw new Error("CloudConvert gagal memproses file ini. Kemungkinan file terproteksi atau korup.");
        }
        // Jika masih 'processing', loop berlanjut...
    }

    if (!finalUrl) throw new Error("Waktu habis! File terlalu besar atau server sedang sibuk.");

    // 7. Download Hasil Akhir & Stream ke User
    const finalFileReq = await fetch(finalUrl);
    
    // Set Header agar browser otomatis download
    const headers = new Headers(finalFileReq.headers);
    headers.set('Content-Disposition', `attachment; filename="${resultFileName}"`);
    headers.set('Access-Control-Allow-Origin', '*');

    return new Response(finalFileReq.body, {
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
