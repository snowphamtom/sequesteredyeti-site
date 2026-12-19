// Shared living economy wallet — site-wide
(function(global){
  const KEY = 'yeti_economy_v1';
  const CASHTAG = 'sequesteredyeti';
  function load(){
    try { return JSON.parse(localStorage.getItem(KEY) || '{"coins":0,"gems":0,"owned":[]}'); }
    catch(e){ return {coins:0,gems:0,owned:[]}; }
  }
  function save(s){ localStorage.setItem(KEY, JSON.stringify(s)); }
  const Economy = {
    get(){ return load(); },
    grant(coins, gems, item){
      const s = load();
      s.coins += coins || 0;
      s.gems += gems || 0;
      if(item && !s.owned.includes(item)) s.owned.push(item);
      save(s);
      return s;
    },
    cashLink(amount){ return 'https://cash.app/$' + CASHTAG + '/' + amount; },
    openShop(){
      const s = load();
      const overlay = document.createElement('div');
      overlay.id = 'yeti-shop';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;';
      overlay.innerHTML = `
        <div style="background:#0b0618;border:1px solid #b47aff;border-radius:20px;padding:24px;max-width:420px;width:100%;color:#fff;">
          <h2 style="margin:0 0 4px;font-size:22px;">♠ Sovereign Shop</h2>
          <p style="margin:0 0 12px;color:#cfd4e6;font-size:14px;">Balance: ${s.coins} coins · ${s.gems} gems<br>Pay via Cash App $sequesteredyeti</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <a href="${Economy.cashLink(0.99)}" target="_blank" style="color:#ffe9a8;text-decoration:none;padding:12px;border:1px solid #3a2a5a;border-radius:10px;">500 Coins — $0.99</a>
            <a href="${Economy.cashLink(3.99)}" target="_blank" style="color:#ffe9a8;text-decoration:none;padding:12px;border:1px solid #3a2a5a;border-radius:10px;">2,500 Coins — $3.99</a>
            <a href="${Economy.cashLink(9.99)}" target="_blank" style="color:#ffe9a8;text-decoration:none;padding:12px;border:1px solid #3a2a5a;border-radius:10px;">10,000 Coins — $9.99</a>
            <a href="${Economy.cashLink(29.99)}" target="_blank" style="color:#ffe9a8;text-decoration:none;padding:12px;border:1px solid #3a2a5a;border-radius:10px;">50,000 Coins — $29.99</a>
            <a href="${Economy.cashLink(4.99)}" target="_blank" style="color:#ffe9a8;text-decoration:none;padding:12px;border:1px solid #3a2a5a;border-radius:10px;">Gold Spade Back — $4.99</a>
            <a href="${Economy.cashLink(9.99)}" target="_blank" style="color:#ffe9a8;text-decoration:none;padding:12px;border:1px solid #3a2a5a;border-radius:10px;">Royal Table Felt — $9.99</a>
          </div>
          <p style="margin:16px 0 8px;font-size:13px;color:#9aa0b8;">After payment, return and tap Grant.</p>
          <button id="grantBtn" style="width:100%;padding:10px;border-radius:20px;border:1px solid #00d632;background:#00d632;color:#000;font-weight:700;cursor:pointer;">Grant last purchase</button>
          <button onclick="document.getElementById('yeti-shop').remove()" style="width:100%;margin-top:8px;padding:10px;border-radius:20px;border:1px solid #ffe9a8;background:transparent;color:#ffe9a8;font-weight:700;cursor:pointer;">Close</button>
        </div>`;
      document.body.appendChild(overlay);
      document.getElementById('grantBtn').onclick = function(){
        Economy.grant(500, 0);
        alert('Granted 500 coins (demo). Adjust amounts per pack.');
        overlay.remove();
      };
    }
  };
  global.YetiEconomy = Economy;
})(window);
