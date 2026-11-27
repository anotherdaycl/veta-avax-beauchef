// Capa de "dirección" para la grabación: cursor visible, ondas de clic, subtítulos, resaltados y logos.
(() => {
  const css = `
  #__cur { position: fixed; z-index: 99999; width: 26px; height: 26px; pointer-events: none; transform: translate(-3px,-2px); transition: transform .08s; filter: drop-shadow(0 2px 4px rgba(0,0,0,.35)); }
  #__cur.down { transform: translate(-3px,-2px) scale(.85); }
  .__rip { position: fixed; z-index: 99998; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; border: 3px solid #e84142; pointer-events: none; animation: __rip .6s ease-out forwards; }
  @keyframes __rip { to { transform: scale(4); opacity: 0; } }
  #__cap { position: fixed; z-index: 99990; left: calc(384px + (100vw - 384px) / 2); bottom: 112px; transform: translate(-50%, 30px); opacity: 0; transition: all .5s cubic-bezier(.2,.8,.2,1);
    background: rgba(15,20,32,.94); color: #fff; border-radius: 22px; padding: 18px 26px; display: flex; gap: 18px; align-items: center; max-width: 1180px; font-family: Figtree, sans-serif; box-shadow: 0 30px 60px -20px rgba(15,20,32,.6); }
  #__cap.on { transform: translate(-50%, 0); opacity: 1; }
  #__cap .n { font-size: 18px; font-weight: 700; background: #e84142; border-radius: 999px; padding: 6px 14px; letter-spacing: .02em; white-space: nowrap; }
  #__cap .t { font-size: 25px; font-weight: 600; letter-spacing: -0.02em; white-space: nowrap; }
  #__cap .d { font-size: 20px; color: #b7c0cf; margin-top: 2px; }
  .__hl { position: fixed; z-index: 99980; pointer-events: none; border-radius: 22px; box-shadow: 0 0 0 4px #e84142, 0 0 0 12px rgba(232,65,66,.22); animation: __hl 1.2s ease-in-out infinite; }
  @keyframes __hl { 50% { box-shadow: 0 0 0 4px #e84142, 0 0 0 20px rgba(232,65,66,.08); } }
  #__big { position: fixed; z-index: 99995; left: calc(384px + (100vw - 384px) / 2); top: 46%; transform: translate(-50%,-50%) scale(.6); opacity: 0; pointer-events: none;
    font-family: Figtree, sans-serif; font-weight: 800; font-size: 64px; letter-spacing: -0.04em; color: #fff; padding: 26px 44px; border-radius: 32px; transition: all .45s cubic-bezier(.2,1.4,.4,1); white-space: nowrap; }
  #__big.on { transform: translate(-50%,-50%) scale(1); opacity: 1; }
  #__big.ok { background: #00875a; } #__big.bad { background: #d0342c; } #__big.info { background: #005ad6; }
  #__logos { position: fixed; z-index: 99970; top: 22px; right: 64px; display: flex; align-items: center; gap: 16px; background: rgba(255,255,255,.95); border-radius: 18px; padding: 10px 16px; box-shadow: 0 10px 30px -12px rgba(15,20,32,.35); }
  #__logos img.f { height: 34px; } #__logos img.a { height: 32px; width: 32px; } #__logos i { width: 1px; height: 26px; background: #dce2ea; }
  #__acct { position: fixed; z-index: 99996; left: 24px; top: 24px; width: 336px; padding: 18px 20px; border-radius: 22px; background: #0f1420; color: #fff; font-family: Figtree, sans-serif; opacity: 0; transform: translateY(-20px); transition: all .45s; }
  #__acct.on { opacity: 1; transform: none; }
  #__acct .k { font-size: 15px; color: #9aa6b8; } #__acct .v { font-size: 24px; font-weight: 700; margin-top: 4px; }
  `;
  const cursor = `<svg id="__cur" viewBox="0 0 24 24"><path d="M3 2l7.5 19 2.6-7.8L21 10.6z" fill="#0f1420" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  function init() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    document.body.insertAdjacentHTML("beforeend", cursor + `<div id="__cap"></div><div id="__big"></div><div id="__acct"></div>
      <div id="__logos"><img class="f" src="img/fcfm.png" alt=""><i></i><img class="a" src="img/avax.svg" alt=""></div>`);
    const c = document.getElementById("__cur");
    c.style.left = "900px"; c.style.top = "600px";
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", (e) => {
      c.classList.add("down");
      const r = document.createElement("div"); r.className = "__rip"; r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px";
      document.body.appendChild(r); setTimeout(() => r.remove(), 700);
    }, true);
    addEventListener("mouseup", () => c.classList.remove("down"), true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  window.__cap = (n, t, d) => {
    const el = document.getElementById("__cap");
    el.classList.remove("on");
    setTimeout(() => { el.innerHTML = `<span class="n">${n}</span><div><div class="t">${t}</div>${d ? `<div class="d">${d}</div>` : ""}</div>`; el.classList.add("on"); }, 250);
  };
  window.__capOff = () => document.getElementById("__cap").classList.remove("on");
  window.__hl = (sel, ms = 2600, pad = 8) => {
    const e = typeof sel === "string" ? document.querySelector(sel) : sel;
    if (!e) return;
    const r = e.getBoundingClientRect(), h = document.createElement("div");
    h.className = "__hl"; Object.assign(h.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + 2 * pad + "px", height: r.height + 2 * pad + "px" });
    document.body.appendChild(h); setTimeout(() => h.remove(), ms);
  };
  window.__big = (txt, kind = "ok", ms = 1800) => {
    const el = document.getElementById("__big");
    el.className = kind; el.textContent = txt;
    requestAnimationFrame(() => el.classList.add("on"));
    setTimeout(() => el.classList.remove("on"), ms);
  };
  window.__acct = (name) => {
    const el = document.getElementById("__acct");
    el.innerHTML = `<div class="k">Cuenta activa en Core Wallet</div><div class="v">${name}</div>`;
    el.classList.add("on"); setTimeout(() => el.classList.remove("on"), 2600);
  };
})();
