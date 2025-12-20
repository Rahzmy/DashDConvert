/* =========================================
   1. VARIABLES & RESET
   ========================================= */
:root {
    /* --- COLOR PALETTE (BLUE THEME) --- */
    --primary: #2563eb;       
    --primary-hover: #1d4ed8; 
    --primary-light: #eff6ff; 
    
    --bg-body: #f1f5f9;       
    --bg-sidebar: #ffffff;    
    
    --text-main: #0f172a;     
    --text-muted: #64748b;    
    
    --border-color: #cbd5e1;  
    --danger: #ef4444;        
    
    /* --- DIMENSIONS --- */
    --sidebar-width: 400px;
}

* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Poppins', sans-serif;
    background-color: var(--bg-body);
    color: var(--text-main);
    height: 100vh;
    display: flex; 
    overflow: hidden;
    font-size: 16px;
}

/* =========================================
   2. SIDEBAR (DESKTOP)
   ========================================= */
.sidebar {
    width: var(--sidebar-width);
    background-color: var(--bg-sidebar);
    padding: 2.5rem;
    display: flex;
    flex-direction: column;
    gap: 2rem;
    border-right: 1px solid var(--border-color);
    box-shadow: 4px 0 24px rgba(0,0,0,0.02);
    overflow-y: auto;
    z-index: 10;
}

.logo {
    font-size: 2rem; 
    font-weight: 800; 
    display: flex;
    align-items: center;
    color: var(--primary);
    margin-bottom: 1.5rem;
    letter-spacing: -1px;
    line-height: 1.1;
}

.logo img {
    height: 80px;
    width: auto;
    margin-right: 0px;
    filter: drop-shadow(0 10px 15px rgba(37, 99, 235, 0.2));
}

.control-group {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
}

.control-group label {
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--text-main);
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

select {
    width: 100%;
    padding: 16px 20px;
    border-radius: 12px;
    border: 2px solid var(--border-color);
    background-color: #fff;
    font-family: inherit;
    font-size: 1.05rem;
    color: var(--text-main);
    cursor: pointer;
    transition: all 0.2s ease;
    font-weight: 500;
    appearance: none;
    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right 1.2rem center;
    background-size: 1.2em;
}

select:hover { border-color: #94a3b8; }
select:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.15); }

/* --- History Section --- */
.history-section {
    flex-grow: 1;
    background: #f8fafc;
    padding: 1.5rem;
    border-radius: 16px;
    border: 2px dashed var(--border-color);
    display: flex;
    flex-direction: column;
    min-height: 200px;
}

.history-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 15px;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 10px;
}

.history-header h4 { font-size: 1rem; color: var(--text-main); font-weight: 700; }
.clear-btn { font-size: 0.85rem; color: var(--danger); background: none; border: none; cursor: pointer; font-weight: 600; }

.history-list { list-style: none; overflow-y: auto; flex: 1; padding-right: 5px; }

.history-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: white;
    padding: 10px 12px;
    border-radius: 8px;
    margin-bottom: 8px;
    border: 1px solid #e2e8f0;
    transition: transform 0.2s;
}

.history-item:hover { transform: translateX(3px); border-color: var(--primary); }
.history-info { display: flex; flex-direction: column; gap: 2px; overflow: hidden; }
.history-name { font-weight: 600; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 180px; }
.history-date { font-size: 0.7rem; color: var(--text-muted); }
.history-badge { font-size: 0.65rem; background: var(--primary-light); color: var(--primary); padding: 2px 6px; border-radius: 4px; width: fit-content; font-weight: 600; }

.btn-download-mini {
    color: var(--primary); background: #eff6ff; width: 30px; height: 30px;
    display: flex; align-items: center; justify-content: center; border-radius: 50%;
    text-decoration: none; transition: 0.2s;
}
.btn-download-mini:hover { background: var(--primary); color: white; }
.empty-msg { text-align: center; color: var(--text-muted); font-size: 0.95rem; margin-top: 1.5rem; font-style: italic; background: none; border: none; }
.footer-copy { font-size: 0.85rem; color: var(--text-muted); text-align: center; margin-top: auto; font-weight: 500; }

/* =========================================
   3. MAIN CONTENT
   ========================================= */
.main-content {
    flex: 1; position: relative; padding: 4rem;
    display: flex; justify-content: center; align-items: center;
    background-color: var(--bg-body);
}

.shape { position: absolute; border-radius: 50%; filter: blur(90px); z-index: 1; opacity: 0.5; }
.shape-1 { top: 5%; left: 5%; width: 400px; height: 400px; background: rgba(37, 99, 235, 0.15); }
.shape-2 { bottom: 5%; right: 5%; width: 500px; height: 500px; background: rgba(56, 189, 248, 0.15); }

.card {
    background: white; padding: 3.5rem; border-radius: 30px;
    box-shadow: 0 25px 60px -15px rgba(0,0,0,0.1);
    width: 100%; max-width: 800px; text-align: center;
    position: relative; z-index: 2; border: 1px solid rgba(255,255,255,0.8);
}

.title-wrapper { display: flex; align-items: center; justify-content: center; gap: 20px; margin-bottom: 0.5rem; flex-wrap: wrap; }
.card-title { font-size: 2.5rem; color: var(--text-main); font-weight: 800; line-height: 1.2; margin: 0; }

.eyes-container { display: flex; justify-content: center; gap: 12px; }
.eye { width: 55px; height: 55px; background: #ffffff; border-radius: 50%; border: 3px solid var(--text-main); position: relative; display: flex; justify-content: center; align-items: center; box-shadow: inset 0 0 10px rgba(0,0,0,0.1); }
.pupil { width: 22px; height: 22px; background-color: var(--primary); border-radius: 50%; position: absolute; transform: rotate(0deg) translateX(14px); transition: transform 0.08s ease-out; }

.card-subtitle { font-size: 1.1rem; color: var(--text-muted); margin-bottom: 3rem; font-weight: 400; }

/* --- Drop Zone --- */
.drop-zone {
    border: 3px dashed var(--border-color); border-radius: 20px; padding: 3.5rem 2rem;
    margin-bottom: 2rem; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    background: #fafafa; cursor: pointer;
}
.drop-zone:hover, .drop-zone.dragover { border-color: var(--primary); background: var(--primary-light); transform: translateY(-4px); }
.drop-zone h3 { font-size: 1.4rem; font-weight: 700; color: var(--text-main); margin-bottom: 15px; }

.icon-upload { font-size: 5rem; color: var(--primary); margin-bottom: 1.5rem; transition: transform 0.3s; }
.drop-zone:hover .icon-upload { transform: scale(1.1); }

/* --- UPLOAD BUTTONS (NEW) --- */
.upload-buttons {
    display: flex; justify-content: center; gap: 15px; flex-wrap: wrap;
}

.btn-upload {
    background-color: var(--primary); color: white; padding: 12px 25px;
    border-radius: 50px; cursor: pointer; display: flex; align-items: center;
    gap: 8px; font-size: 1rem; min-width: 140px; justify-content: center;
    font-weight: 600; transition: all 0.3s; box-shadow: 0 4px 15px rgba(37, 99, 235, 0.3);
}
.btn-upload:hover { background-color: var(--primary-hover); transform: translateY(-2px); box-shadow: 0 8px 20px rgba(37, 99, 235, 0.4); }

.btn-drive {
    background-color: #ffffff; color: #1f1f1f; border: 2px solid #e0e0e0; box-shadow: 0 2px 5px rgba(0,0,0,0.05);
}
.btn-drive:hover { background-color: #f8f9fa; border-color: #cbd5e1; color: #0f172a; }

/* --- STATUS MESSAGES (NEW) --- */
.status-msg {
    margin: 15px 0; padding: 12px; border-radius: 12px; font-weight: 600; font-size: 0.95rem;
    display: flex; align-items: center; justify-content: center; gap: 8px; animation: fadeIn 0.4s ease;
}
.success-msg { background-color: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }

/* --- File Preview --- */
.file-preview {
    display: none; justify-content: space-between; align-items: center; margin-bottom: 2rem;
    background: #f8fafc; padding: 16px 24px; border-radius: 16px; border: 2px solid var(--border-color); animation: fadeIn 0.3s ease;
}
@keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

.file-info { display: flex; align-items: center; gap: 15px; overflow: hidden; }
.file-info span { font-size: 1.1rem; font-weight: 600; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 250px; }
.icon-file { color: var(--primary); font-size: 1.8rem; }
.btn-close { background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 1.4rem; padding: 5px; transition: color 0.2s; }
.btn-close:hover { color: var(--danger); }

/* --- Convert Button --- */
.convert-btn {
    width: 100%; padding: 22px; border: none; border-radius: 16px; background: var(--primary);
    color: white; font-size: 1.2rem; font-weight: 700; cursor: pointer; opacity: 0.6; pointer-events: none;
    transition: all 0.3s; display: flex; justify-content: center; align-items: center; gap: 12px;
    box-shadow: 0 10px 20px -5px rgba(37, 99, 235, 0.3);
}
.convert-btn:not([disabled]) { opacity: 1; pointer-events: auto; }
.convert-btn:hover:not([disabled]) { background: var(--primary-hover); box-shadow: 0 15px 25px -5px rgba(37, 99, 235, 0.4); transform: translateY(-2px); }

.loader { display: none; width: 24px; height: 24px; border: 4px solid rgba(255,255,255,0.3); border-radius: 50%; border-top: 4px solid #fff; animation: spin 1s linear infinite; }
@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
.error-msg { color: var(--danger); margin-top: 20px; font-size: 1rem; font-weight: 600; }

/* --- RESULT CONTAINER (NEW) --- */
.result-container {
    margin-top: 20px; padding-top: 20px; border-top: 2px dashed var(--border-color); animation: fadeIn 0.5s ease;
}

.btn-download-result {
    width: 100%; padding: 18px; border: none; border-radius: 16px; background: #10b981;
    color: white; font-size: 1.1rem; font-weight: 700; cursor: pointer; transition: all 0.3s;
    display: flex; justify-content: center; align-items: center; gap: 10px;
    box-shadow: 0 8px 20px rgba(16, 185, 129, 0.3); margin-top: 10px;
}
.btn-download-result:hover { background: #059669; transform: translateY(-2px); box-shadow: 0 12px 25px rgba(16, 185, 129, 0.4); }

/* =========================================
   4. RESPONSIVE DESIGN (HP/MOBILE)
   ========================================= */
@media (max-width: 768px) {
    body { flex-direction: column; height: auto; overflow-y: auto; }
    .sidebar { width: 100%; height: auto; padding: 2rem 1.5rem; gap: 1.5rem; border-right: none; border-bottom: 2px solid var(--border-color); box-shadow: none; }
    .logo { justify-content: center; font-size: 1.8rem; }
    .logo img { height: 80px; }
    .history-section { display: flex; margin-top: 10px; max-height: 250px; overflow-y: auto; border: 2px dashed #cbd5e1; padding: 10px; }
    .footer-copy { display: none; }
    .main-content { padding: 1.5rem; }
    .card { padding: 2.5rem 1.5rem; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); border: 1px solid var(--border-color); }
    .card-title { font-size: 1.8rem; }
    .drop-zone { padding: 2.5rem 1rem; }
    .icon-upload { font-size: 4rem; }
    .shape { display: none; }
}
