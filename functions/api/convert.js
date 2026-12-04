/**
 * Backend Cloudflare Pages - Powered by ConvertAPI v2
 * Mendukung konversi dokumen (PDF, DOCX, XLSX, PPTX, TXT, CSV) & Web URL ke PDF
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1. Ambil & Rotasi Token ConvertAPI
    const rawSecrets = env.CONVERTAPI_SECRET;
    if (!rawSecrets) {
      return jsonError('Server Error: CONVERTAPI_SECRET belum dipasang di Cloudflare.', 500);
    }

    const secrets = rawSecrets.split(',').map(s => s.trim()).filter(Boolean);
    const API_SECRET = secrets[Math.floor(Math.random() * secrets.length)];

    // 2. Parse FormData
    const formData = await request.formData();
    const file = formData.get('file');
    const urlInput = formData.get('url');
    const targetFormat = (formData.get('target_format') || '').toLowerCase();

    if (!targetFormat) {
      return jsonError('Format tujuan tidak ditentukan.', 400);
    }

    // ==========================================
    // MODE A: WEB URL KE PDF
    // ==========================================
    if (urlInput) {
      const apiEndpoint = `https://v2.convertapi.com/convert/web/to/pdf?Secret=${API_SECRET}&StoreFile=false`;
      
      const apiRes = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Parameters: [
            { Name: 'Url', Value: urlInput },
            { Name: 'ConversionDelay', Value: 2 } // Tunggu 2 detik agar JS halaman selesai render
          ]
        })
      });

      const data = await apiRes.json();
      if (!apiRes.ok || !data.Files || data.Files.length === 0) {
        throw new Error(data.Message || 'Gagal mengonversi URL ke PDF. Pastikan link publik & valid.');
      }

      const fileBuffer = base64ToArrayBuffer(data.Files[0].FileData);
      return new Response(fileBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="website_convert.pdf"'
        }
      });
    }

    // ==========================================
    // MODE B: KONVERSI FILE DOKUMEN
    // ==========================================
    if (!file) {
      return jsonError('File tidak ditemukan dalam permintaan.', 400);
    }

    let inputExt = file.name.split('.').pop().toLowerCase();
    if (['jpeg', 'jpe', 'peg'].includes(inputExt)) inputExt = 'jpg';

    // Mapping nama format yang dikenali endpoint ConvertAPI
    const formatAlias = {
      'jpg': 'jpg',
      'png': 'png',
      'webp': 'webp',
      'pdf': 'pdf',
      'docx': 'docx',
      'doc': 'doc',
      'xlsx': 'xlsx',
      'xls': 'xls',
      'pptx': 'pptx',
      'ppt': 'ppt',
      'txt': 'txt',
      'csv': 'csv'
    };

    const fromFmt = formatAlias[inputExt] || inputExt;
    const toFmt = formatAlias[targetFormat] || targetFormat;

    // Kirim sebagai multipart/form-data langsung ke ConvertAPI
    const upstreamForm = new FormData();
    upstreamForm.append('File', file, file.name);
    upstreamForm.append('StoreFile', 'false');

    const convertUrl = `https://v2.convertapi.com/convert/${fromFmt}/to/${toFmt}?Secret=${API_SECRET}`;
    const apiRes = await fetch(convertUrl, {
      method: 'POST',
      body: upstreamForm
    });

    const resultData = await apiRes.json();

    if (!apiRes.ok || !resultData.Files || resultData.Files.length === 0) {
      const errMsg = resultData.Message || `Konversi dari .${fromFmt} ke .${toFmt} gagal atau tidak didukung.`;
      throw new Error(errMsg);
    }

    const convertedFile = resultData.Files[0];
    const outputBuffer = base64ToArrayBuffer(convertedFile.FileData);
    const cleanBaseName = file.name.replace(/\.[^/.]+$/, '');
    const finalFilename = `${cleanBaseName}.${toFmt}`;

    return new Response(outputBuffer, {
      status: 200,
      headers: {
        'Content-Type': getMimeType(toFmt),
        'Content-Disposition': `attachment; filename="${encodeURIComponent(finalFilename)}"`
      }
    });

  } catch (err) {
    return jsonError(err.message || 'Terjadi kesalahan internal server.', 500);
  }
}

// --- HELPER FUNCTIONS ---

function jsonError(message, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function base64ToArrayBuffer(base64) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

function getMimeType(ext) {
  const mimes = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain; charset=utf-8',
    csv: 'text/csv; charset=utf-8',
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp'
  };
  return mimes[ext] || 'application/octet-stream';
}
