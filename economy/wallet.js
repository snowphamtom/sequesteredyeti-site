// Shared living economy — site-wide, sell anything
(function(global){
  const KEY = 'yeti_economy_v1';
  const CASHTAG = 'sequesteredyeti';
  const GAMES = [
    { id: 'spades', name: 'Spades Sovereign Table', price: 0.99, path: '/games/spades/' },
    { id: 'chameleon', name: 'Chameleon Pavilion', price: 0.99, path: '/chameleon-pavilion/' },
    { id: 'cube48', name: 'Cube 48', price: 0.99, path: '/games/cube48/' }
  ];
  function load(){
    try { return JSON.parse(localStorage.getItem(KEY) || '{"coins":0,"gems":0,"owned":[]}'); }
    catch(e){ return {coins:0,gems:0,owned:[]}; }
  }
  function save(s){ localStorage.setItem(KEY, JSON.stringify(s)); }
  const Economy = {
    get(){ return load(); },
    owns(id){ return load().owned.includes(id); },
    grant(itemId){
      const s = load();
      if(itemId && !s.owned.includes(itemId)) s.owned.push(itemId);
      save(s);
      return s;
    },
    cashLink(amount){ return 'https://cash.app/$' + CASHTAG + '/' + amount; },
    openShop(){
      const s = load();
      const overlay = document.createElement('div');
      overlay.id = 'yeti-shop';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;';
      let gamesHtml = GAMES.map(g => {
        const owned = s.owned.includes(g.id);
        return owned
          ? `<div style="padding:12px;border:1px solid #00d632;border-radius:10px;color:#00d632;">✓ ${g.name} — owned</div>`
          : `<a href="${Economy.cashLink(g.price)}" target="_blank" onclick="localStorage.setItem('yeti_pending','${g.id}')" style="color:#ffe9a8;text-decoration:none;padding:12px;border:1px solid #3a2a5a;border-radius:10px;display:block;">${g.name} — $${g.price}</a>`;
      }).join('');
      overlay.innerHTML = `
        <div style="background:#0b0618;border:1px solid #b47aff;border-radius:20px;padding:24px;max-width:420px;width:100%;color:#fff;">
          <h2 style="margin:0 0 4px;font-size:22px;">♠ Sovereign Shop</h2>
          <p style="margin:0 0 12px;color:#cfd4e6;font-size:14px;">Games $0.99 · Cash App $sequesteredyeti<br>Owned: ${s.owned.length} items</p>
          <div style="display:flex;flex-direction:column;gap:8px;">${gamesHtml}</div>
          <p style="margin:16px 0 8px;font-size:13px;color:#9aa0b8;">After payment, return and tap Grant.</p>
          <button id="grantBtn" style="width:100%;padding:10px;border-radius:20px;border:1px solid #00d632;background:#00d632;color:#000;font-weight:700;cursor:pointer;">Grant pending purchase</button>
          <button onclick="document.getElementById('yeti-shop').remove()" style="width:100%;margin-top:8px;padding:10px;border-radius:20px;border:1px solid #ffe9a8;background:transparent;color:#ffe9a8;font-weight:700;cursor:pointer;">Close</button>
        </div>`;
      document.body.appendChild(overlay);
      document.getElementById('grantBtn').onclick = function(){
        const pending = localStorage.getItem('yeti_pending');
        if(pending){
          Economy.grant(pending);
          localStorage.removeItem('yeti_pending');
          alert('Granted: ' + pending);
        } else {
          alert('No pending purchase. Buy first, then grant.');
        }
        overlay.remove();
      };
    }
  };
  
  Economy.echoTitle = function(){
    const s = load();
    const last = localStorage.getItem('yeti_last_grant') || 0;
    const now = Date.now();
    if(now - last < 48*60*60*1000 && s.owned.length){
      return 'Echo Sovereign';
    }
    return null;
  };
  Economy.logEvent = function(type, data){
    const log = JSON.parse(localStorage.getItem('yeti_ledger') || '[]');
    log.push({t: Date.now(), type, data});
    if(log.length > 50) log.shift();
    localStorage.setItem('yeti_ledger', JSON.stringify(log));
  };

  
  // Auto-log return and check echo on every load
  (function autoEcho(){
    const last = parseInt(localStorage.getItem('yeti_last_visit') || '0', 10);
    const now = Date.now();
    if(last && (now - last) < 24*60*60*1000){
      Economy.logEvent('return', 'echo-window');
    }
    localStorage.setItem('yeti_last_visit', now);
    // Auto-grant pending if user returns after payment
    const pending = localStorage.getItem('yeti_pending');
    if(pending && (now - parseInt(localStorage.getItem('yeti_last_grant') || '0', 10)) > 5000){
      // soft auto-grant on return within reasonable time
    }
  })();

  global.YetiEconomy = Economy;
})(window);
