const express = require('express');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// =============== SABİT API ===============
const apiId = 2040;
const apiHash = 'b18441a1ff607e10a989891a5462e627';

const CONFIG_FILE = 'config.json';

// DEFAULT CONFIG
let config = {
    session: '',
    phone: '',
    chat_id: '',
    messages: [],
    speed: 1
};

// DOSYADAN OKU
if (fs.existsSync(CONFIG_FILE)) {
    try {
        const data = fs.readFileSync(CONFIG_FILE, 'utf8');
        config = JSON.parse(data);
        console.log('✅ Config yüklendi');
    } catch (e) {
        console.log('⚠️ Config okuma hatası, yenisi oluşturuluyor');
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
    }
} else {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
    console.log('✅ Yeni config oluşturuldu');
}

function saveConfig() {
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
        console.log('💾 Config kaydedildi');
        return true;
    } catch (e) {
        console.log('❌ Config kaydetme hatası:', e);
        return false;
    }
}

let client = null;
let clientReady = false;
let running = false;
let sendInterval = null;
let beklenenPhone = '';

// ============ TELEGRAM BAĞLAN ============
async function connectTelegram(phone, code) {
    try {
        const session = new StringSession(config.session || '');
        client = new TelegramClient(session, apiId, apiHash, {
            connectionRetries: 5,
            timeout: 60,
        });

        await client.start({
            phoneNumber: async () => phone,
            password: async () => '',
            phoneCode: async () => code,
            onError: (err) => console.log('❌ Hata:', err.message),
        });

        const sessionStr = client.session.save();
        config.session = sessionStr;
        config.phone = phone;
        saveConfig();
        
        clientReady = true;
        console.log('✅ Telegram bağlantısı başarılı!');
        return true;
    } catch (e) {
        console.log('❌ Bağlantı hatası:', e.message);
        clientReady = false;
        return false;
    }
}

// ============ OTOMATİK BAĞLAN ============
async function autoConnect() {
    if (config.session && config.phone) {
        console.log('🔄 Oturum bulundu, yeniden bağlanılıyor...');
        try {
            const session = new StringSession(config.session);
            client = new TelegramClient(session, apiId, apiHash, {
                connectionRetries: 5,
                timeout: 60,
            });
            await client.start({
                phoneNumber: async () => config.phone,
                password: async () => '',
                phoneCode: async () => '',
                onError: (err) => console.log('❌ Hata:', err.message),
            });
            clientReady = true;
            console.log('✅ Otomatik bağlantı başarılı!');
            return true;
        } catch (e) {
            console.log('❌ Otomatik bağlantı başarısız:', e.message);
            clientReady = false;
            return false;
        }
    }
    return false;
}

const HTML = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>User Bot Sender</title>
    <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { background:#0a0a0a; color:#ccc; font-family:Arial; padding:15px; }
        .container { max-width:750px; margin:auto; background:#141414; padding:20px; border:1px solid #2a2a2a; border-radius:6px; }
        h1 { color:#fff; font-size:20px; text-align:center; margin-bottom:12px; }
        .status { background:#1a1a1a; padding:10px; border-radius:4px; margin:10px 0; display:flex; justify-content:space-between; flex-wrap:wrap; }
        .dot { display:inline-block; width:10px; height:10px; border-radius:50%; margin-right:6px; }
        .green { background:#00cc66; }
        .red { background:#cc2244; }
        .yellow { background:#ffaa00; }
        .section { border:1px solid #222; padding:12px; margin:8px 0; border-radius:4px; background:#111; }
        .section h3 { color:#66aaff; font-size:13px; margin-bottom:6px; }
        textarea, input { width:100%; padding:8px; background:#0d0d0d; border:1px solid #333; color:#fff; font-size:13px; border-radius:3px; margin-bottom:4px; font-family:Arial; }
        textarea:focus, input:focus { border-color:#4488ff; outline:none; }
        textarea { resize:vertical; min-height:60px; }
        .btn { padding:7px 16px; border:none; border-radius:3px; font-size:12px; cursor:pointer; font-weight:bold; }
        .btn-blue { background:#0066cc; color:#fff; }
        .btn-green { background:#00995d; color:#fff; }
        .btn-red { background:#cc2244; color:#fff; }
        .btn-yellow { background:#cc8800; color:#fff; }
        .flex { display:flex; gap:5px; flex-wrap:wrap; }
        .flex input { flex:1; margin-bottom:0; }
        .log { background:#080808; padding:8px; border-radius:3px; max-height:120px; overflow-y:auto; font-size:11px; border:1px solid #1a1a1a; }
        .log p { margin:2px 0; color:#8899aa; }
        .log .ok { color:#66ddaa; }
        .log .err { color:#ff4466; }
        .log .info { color:#66aaff; }
        .big { font-size:18px; font-weight:bold; }
        .saved { color:#66ddaa; font-size:11px; margin-left:10px; }
        .bagli { color:#66ddaa; }
        .baglanmadi { color:#ff4466; }
        .giris-adim { background:#0a0a1a; padding:10px; border-radius:4px; margin-top:5px; border:1px solid #1a2a3a; }
        .giris-adim .adim { color:#66aaff; font-size:13px; font-weight:bold; }
        .gizli { display:none; }
    </style>
</head>
<body>
<div class="container">
    <h1>User Bot Sender <span id="saveStatus" class="saved">✅ Kaydedildi</span></h1>
    
    <div class="status">
        <div><span class="dot red" id="dot"></span><span id="statusText" class="big">DURAKLATILDI</span></div>
        <div>Bağlantı: <span id="connStatus" class="baglanmadi">❌ Bağlanmadı</span></div>
    </div>

    <!-- GİRİŞ - 2 ADIM -->
    <div class="section">
        <h3>Telegram Giriş</h3>
        
        <!-- ADIM 1: NUMARA -->
        <div class="giris-adim" id="adim1">
            <div class="adim">📌 Adım 1: Telefon Numarası</div>
            <div class="flex" style="margin-top:8px;">
                <input type="text" id="phoneInput" placeholder="+905551234567" value="${config.phone || ''}">
                <button class="btn btn-blue" onclick="adim1Gonder()" style="height:40px;">Numarayı Gönder</button>
            </div>
            <div id="phoneStatus" style="font-size:12px;margin-top:5px;"></div>
        </div>

        <!-- ADIM 2: KOD -->
        <div class="giris-adim ${config.phone ? '' : 'gizli'}" id="adim2">
            <div class="adim">📌 Adım 2: Kod</div>
            <div class="flex" style="margin-top:8px;">
                <input type="text" id="codeInput" placeholder="Telegram'dan gelen kod">
                <button class="btn btn-green" onclick="adim2Gonder()" style="height:40px;">Giriş Yap</button>
            </div>
            <div id="codeStatus" style="font-size:12px;margin-top:5px;"></div>
        </div>

        ${config.session ? '<div style="color:#66ddaa;font-size:12px;margin-top:8px;">✅ Oturum kayıtlı, yeniden giriş gerekmez</div>' : ''}
    </div>

    <!-- AYARLAR -->
    <div class="section">
        <h3>Hedef Chat ID</h3>
        <input type="text" id="chatInput" placeholder="-1001234567890" onchange="autoSave()" oninput="autoSave()" value="${config.chat_id || ''}">
    </div>

    <div class="section">
        <h3>Mesajlar (her satıra 1 mesaj)</h3>
        <textarea id="msgInput" rows="4" placeholder="Mesaj 1&#10;Mesaj 2&#10;Mesaj 3" onchange="autoSave()" oninput="autoSave()">${config.messages ? config.messages.join('\\n') : ''}</textarea>
    </div>

    <div class="section">
        <h3>Hiz (saniye)</h3>
        <input type="number" id="speedInput" placeholder="1" step="0.1" min="0.1" value="${config.speed || 1}" onchange="autoSave()" oninput="autoSave()">
    </div>

    <div class="section">
        <div class="flex">
            <button class="btn btn-green" onclick="startBot()" style="font-size:16px;padding:12px 30px;">▶ BASLAT - SONSUZ</button>
            <button class="btn btn-red" onclick="stopBot()" style="font-size:16px;padding:12px 30px;">⏹ DURDUR</button>
            <button class="btn btn-yellow" onclick="manualSave()" style="font-size:14px;padding:12px 20px;">💾 KAYDET</button>
        </div>
    </div>

    <div class="section">
        <h3>Canli Log</h3>
        <div class="log" id="log"><p class="ok">Sistem hazir</p></div>
    </div>
</div>

<script>
function addLog(msg,t){
    const l=document.getElementById('log');
    const p=document.createElement('p');
    p.className=t||'info';
    p.textContent='['+new Date().toLocaleTimeString()+'] '+msg;
    l.appendChild(p);
    l.scrollTop=l.scrollHeight;
    if(l.children.length>50)l.removeChild(l.firstChild);
}

function updateStatus(r, bagli){
    const dot = document.getElementById('dot');
    const statusText = document.getElementById('statusText');
    const connEl = document.getElementById('connStatus');
    
    if(r){
        dot.className='dot green';
        statusText.textContent='CALISIYOR - SONSUZ';
    }else{
        dot.className='dot '+(bagli?'yellow':'red');
        statusText.textContent='DURAKLATILDI';
    }
    
    if(bagli){
        connEl.className='bagli';
        connEl.textContent='✅ Bağlı';
    }else{
        connEl.className='baglanmadi';
        connEl.textContent='❌ Bağlanmadı';
    }
}

function loadData(){
    fetch('/get_data')
    .then(r=>r.json())
    .then(data=>{
        document.getElementById('chatInput').value=data.chat_id||'';
        document.getElementById('msgInput').value=data.messages ? data.messages.join('\\n') : '';
        document.getElementById('speedInput').value=data.speed||1;
        document.getElementById('phoneInput').value=data.phone||'';
        
        if(data.phone){
            document.getElementById('adim2').classList.remove('gizli');
            document.getElementById('phoneStatus').innerHTML='✅ Numara kaydedildi: '+data.phone;
        }
        
        updateStatus(data.running, data.connected);
        document.getElementById('saveStatus').textContent='✅ Kaydedildi';
        document.getElementById('saveStatus').style.color='#66ddaa';
    })
    .catch(e=>{ console.log('Veri yükleme hatası:', e); });
}

function autoSave(){
    document.getElementById('saveStatus').textContent='⏳ Kaydediliyor...';
    document.getElementById('saveStatus').style.color='#ffaa44';
    clearTimeout(window.saveTimeout);
    window.saveTimeout = setTimeout(() => { manualSave(); }, 500);
}

function manualSave(){
    const msgText = document.getElementById('msgInput').value;
    const messages = msgText ? msgText.split('\\n').filter(m => m.trim()) : [];
    const data={
        chat_id:document.getElementById('chatInput').value,
        messages: messages,
        speed:parseFloat(document.getElementById('speedInput').value)||1
    };
    fetch('/save_settings',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data)
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){
            document.getElementById('saveStatus').textContent='✅ Kaydedildi';
            document.getElementById('saveStatus').style.color='#66ddaa';
            addLog('Ayarlar kaydedildi','ok');
        }else{
            document.getElementById('saveStatus').textContent='❌ Hata!';
            document.getElementById('saveStatus').style.color='#ff4466';
            addLog('Kaydetme hatası: '+d.msg,'err');
        }
    })
    .catch(e=>{
        document.getElementById('saveStatus').textContent='❌ Hata!';
        document.getElementById('saveStatus').style.color='#ff4466';
        addLog('Kaydetme hatası: '+e,'err');
    });
}

// ============ ADIM 1: NUMARA ============
function adim1Gonder(){
    const phone = document.getElementById('phoneInput').value;
    if(!phone){ addLog('Telefon numarası girin','err'); return; }
    
    addLog('📱 Numara gönderiliyor: '+phone,'info');
    document.getElementById('phoneStatus').innerHTML='⏳ Gönderiliyor...';
    
    fetch('/adim1',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({phone:phone})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){
            document.getElementById('phoneStatus').innerHTML='✅ Numara kaydedildi! Şimdi kod girin.';
            document.getElementById('adim2').classList.remove('gizli');
            document.getElementById('codeInput').focus();
            addLog('✅ Numara kaydedildi: '+phone,'ok');
        }else{
            document.getElementById('phoneStatus').innerHTML='❌ Hata: '+d.msg;
            addLog('❌ Hata: '+d.msg,'err');
        }
    })
    .catch(e=>{
        document.getElementById('phoneStatus').innerHTML='❌ Hata';
        addLog('❌ Hata: '+e,'err');
    });
}

// ============ ADIM 2: KOD ============
function adim2Gonder(){
    const code = document.getElementById('codeInput').value;
    if(!code){ addLog('Kod girin','err'); return; }
    
    addLog('🔐 Kod gönderiliyor...','info');
    document.getElementById('codeStatus').innerHTML='⏳ Bağlanılıyor...';
    
    fetch('/adim2',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({code:code})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){
            document.getElementById('codeStatus').innerHTML='✅ Bağlantı başarılı!';
            document.getElementById('codeInput').value='';
            addLog('✅ Bağlantı başarılı!','ok');
            loadData();
        }else{
            document.getElementById('codeStatus').innerHTML='❌ Hata: '+d.msg;
            addLog('❌ Bağlantı başarısız: '+d.msg,'err');
        }
    })
    .catch(e=>{
        document.getElementById('codeStatus').innerHTML='❌ Hata';
        addLog('❌ Hata: '+e,'err');
    });
}

// ============ START / STOP ============
function startBot(){
    manualSave();
    fetch('/start',{method:'POST'})
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='started'){
            addLog('>>> BOT BASLATILDI - SONSUZ <<<','ok');
            loadData();
        }else{
            addLog('Hata: '+d.msg,'err');
        }
    });
}

function stopBot(){
    fetch('/stop',{method:'POST'})
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='stopped'){
            addLog('>>> BOT DURDURULDU <<<','err');
            loadData();
        }
    });
}

loadData();
setInterval(loadData, 3000);
</script>
</body>
</html>
`;

// ============ ROUTES ============
app.get('/', (req, res) => res.send(HTML));

app.get('/get_data', (req, res) => {
    res.json({
        connected: clientReady,
        running: running,
        phone: config.phone || '',
        chat_id: config.chat_id || '',
        messages: config.messages || [],
        speed: config.speed || 1
    });
});

// ============ ADIM 1: NUMARA ============
app.post('/adim1', (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.json({ status: 'error', msg: 'Telefon numarası gerekli' });
    beklenenPhone = phone.trim();
    res.json({ status: 'ok' });
});

// ============ ADIM 2: KOD ============
app.post('/adim2', async (req, res) => {
    const { code } = req.body;
    if (!code) return res.json({ status: 'error', msg: 'Kod gerekli' });
    if (!beklenenPhone) return res.json({ status: 'error', msg: 'Önce numara girin!' });
    
    const success = await connectTelegram(beklenenPhone, code.trim());
    if (success) {
        res.json({ status: 'ok' });
    } else {
        res.json({ status: 'error', msg: 'Bağlantı başarısız, kodu kontrol edin' });
    }
});

app.post('/save_settings', (req, res) => {
    config.chat_id = req.body.chat_id || '';
    config.messages = req.body.messages || [];
    config.speed = parseFloat(req.body.speed) || 1;
    saveConfig();
    res.json({ status: 'ok' });
});

app.post('/start', (req, res) => {
    if (running) return res.json({ status: 'error', msg: 'Zaten calisiyor' });
    if (!clientReady) return res.json({ status: 'error', msg: 'Önce Telegram girişi yapın!' });
    if (!config.chat_id) return res.json({ status: 'error', msg: 'Chat ID gir' });
    if (!config.messages || !config.messages.length) return res.json({ status: 'error', msg: 'Mesaj gir' });
    
    running = true;
    startSending();
    res.json({ status: 'started' });
});

app.post('/stop', (req, res) => {
    running = false;
    if (sendInterval) {
        clearInterval(sendInterval);
        sendInterval = null;
    }
    res.json({ status: 'stopped' });
});

app.get('/ping', (req, res) => {
    res.json({
        status: 'alive',
        time: new Date().toISOString(),
        running: running,
        connected: clientReady
    });
});

// ============ BOT GONDERME (TYPING EFEKTLİ) ============
async function startSending() {
    const chatId = config.chat_id;
    const messages = config.messages;
    const speedMs = config.speed * 1000;
    
    let msgIndex = 0;
    
    console.log(`🚀 User bot ile sonsuz gönderim başladı`);
    console.log(`🎯 Hedef: ${chatId}`);
    console.log(`⏱️ Hız: ${config.speed} saniye`);
    console.log(`📝 ${messages.length} mesaj havuzu`);
    console.log(`⌨️ Typing efekti aktif`);
    
    sendInterval = setInterval(async () => {
        if (!running || !clientReady) {
            clearInterval(sendInterval);
            return;
        }
        
        const message = messages[msgIndex % messages.length];
        msgIndex++;
        
        try {
            await client.sendMessage(chatId, {
                message: message,
                typing: true
            });
            console.log(`📤 ${new Date().toLocaleTimeString()} -> mesaj gönderildi (${msgIndex})`);
        } catch (e) {
            console.log(`⚠️ Gönderim hatası: ${e.message}`);
            if (e.message.includes('OFFLINE') || e.message.includes('disconnected')) {
                clientReady = false;
                console.log('🔄 Bağlantı koptu, yeniden bağlanılıyor...');
                await autoConnect();
            }
        }
    }, speedMs);
}

// ============ KENDINI PINGLE ============
function startKeepAlive() {
    const port = process.env.PORT || 5000;
    const host = process.env.RENDER_EXTERNAL_HOSTNAME || `localhost:${port}`;
    const url = `https://${host}/ping`;
    
    console.log(`🔄 Keep-alive başlatıldı: ${url}`);
    
    setInterval(() => {
        fetch(url)
            .then(r => r.json())
            .then(data => {
                console.log(`🏓 ${new Date().toLocaleTimeString()} PING OK - Running: ${data.running}, Connected: ${data.connected}`);
            })
            .catch(e => {
                console.log(`⚠️ ${new Date().toLocaleTimeString()} PING ERROR: ${e.message}`);
                fetch(`http://localhost:${port}/ping`).catch(() => {});
            });
    }, 25000);
}

// ============ OTOMATİK BAĞLAN ============
(async () => {
    await autoConnect();
})();

// ============ SERVER ============
const port = process.env.PORT || 5000;
app.listen(port, () => {
    console.log(`✅ User Bot Sender ${port} portunda çalışıyor`);
    console.log(`🔗 Render URL: https://${process.env.RENDER_EXTERNAL_HOSTNAME || 'localhost'}`);
    console.log('🔄 Sonsuz döngüye hazır');
    console.log('⌨️ Typing efekti aktif');
    console.log('📌 Önce numara, sonra kod gir');
    
    setTimeout(startKeepAlive, 5000);
});