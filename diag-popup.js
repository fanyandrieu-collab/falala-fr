/* FALALA · ouvre le questionnaire diagnostic en fenêtre flottante.
   Tous les liens vers diagnostic.html s'ouvrent par-dessus la page.
   Sans JavaScript, ou en Ctrl/Cmd+clic, le lien ouvre la page normale. */
(function(){
  const css = `
  .fdiag{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:12px;background:rgba(16,16,16,.62);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);animation:fdiag-in .25s ease}
  .fdiag-box{position:relative;width:min(640px,100%);height:min(860px,100%);background:#fff;border:2px solid #101010;border-radius:26px;box-shadow:5px 5px 0 #101010;overflow:hidden;animation:fdiag-up .45s cubic-bezier(.3,1.4,.5,1)}
  .fdiag-box iframe{display:block;width:100%;height:100%;border:0}
  .fdiag-forme{position:absolute;pointer-events:none;filter:drop-shadow(3px 3px 0 #101010);animation:fdiag-flotte 8s ease-in-out infinite}
  @keyframes fdiag-in{from{opacity:0}}
  @keyframes fdiag-up{from{opacity:0;transform:translateY(40px) scale(.96) rotate(-1deg)}}
  @keyframes fdiag-flotte{50%{transform:translateY(-12px) rotate(12deg)}}
  @media (max-width:600px){.fdiag{padding:0}.fdiag-box{width:100%;height:100%;border:0;border-radius:0;box-shadow:none}.fdiag-forme{display:none}}
  @media (prefers-reduced-motion:reduce){.fdiag,.fdiag-box,.fdiag-forme{animation:none}}
  html.fdiag-ouvert,html.fdiag-ouvert body{overflow:hidden}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const etoile = c => `<svg class="fdiag-forme" viewBox="0 0 100 100" style="${c}"><polygon fill="currentColor" stroke="#101010" stroke-width="3" stroke-linejoin="round" points="50,4 61.8,36 96,37.6 69.1,58.6 78.5,91.4 50,72.4 21.5,91.4 30.9,58.6 4,37.6 38.2,36"/></svg>`;
  const fleur = c => `<svg class="fdiag-forme" viewBox="0 0 100 100" style="${c}"><g fill="currentColor" stroke="#101010" stroke-width="3"><circle cx="50" cy="27" r="22"/><circle cx="50" cy="73" r="22"/><circle cx="27" cy="50" r="22"/><circle cx="73" cy="50" r="22"/></g><circle cx="50" cy="50" r="12" fill="#FFC21A" stroke="#101010" stroke-width="3"/></svg>`;
  let ouvert = null, avant = null;
  function ferme(){
    if (!ouvert) return;
    ouvert.remove(); ouvert = null;
    document.documentElement.classList.remove('fdiag-ouvert');
    if (avant && avant.focus) avant.focus();
  }
  function ouvre(href){
    if (ouvert) return;
    avant = document.activeElement;
    const u = new URL(href, location.href); u.searchParams.set('popup', '1');
    const o = document.createElement('div');
    o.className = 'fdiag'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Mon diagnostic gratuit');
    o.innerHTML = etoile('left:4%;top:7%;width:86px;color:#FF3D9A') + fleur('right:5%;top:10%;width:100px;color:#C6A4F4;animation-delay:-3s') + etoile('left:7%;bottom:9%;width:70px;color:#DCFF2E;animation-delay:-5s') + fleur('right:6%;bottom:7%;width:78px;color:#FF6A2B;animation-delay:-2s')
      + '<div class="fdiag-box"><iframe title="Mon diagnostic gratuit" src="' + u.href + '"></iframe></div>';
    o.addEventListener('click', e => { if (e.target === o) ferme(); });
    document.body.appendChild(o); ouvert = o;
    document.documentElement.classList.add('fdiag-ouvert');
    const fr = o.querySelector('iframe'); fr.addEventListener('load', () => { try { fr.contentWindow.focus(); } catch(e){} });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const u = new URL(a.getAttribute('href'), location.href);
    if (u.origin !== location.origin || !/\/diagnostic\.html$/.test(u.pathname)) return;
    e.preventDefault(); ouvre(u.href);
  });
  // On vérifie que le message vient bien de la fenêtre du diagnostic (marche aussi quand la page est ouverte en file://).
  addEventListener('message', e => { if (e.data === 'falala-diag-fermer' && ouvert && e.source === ouvert.querySelector('iframe').contentWindow) ferme(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') ferme(); });
})();
