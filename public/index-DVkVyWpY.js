/* Rescue file: browsers stuck on an old cached page ask for this old filename. It fetches the new version and reloads once. See README > Fix log. */
(function(){var k='ss-rescue',n=+(sessionStorage.getItem(k)||0);if(n>2)return;sessionStorage.setItem(k,n+1);
document.body.innerHTML='<p style="font:700 18px system-ui;text-align:center;margin-top:40vh;color:#2B211C">Updating Secret Santa…</p>';
var go=function(){location.reload()};
if(!('serviceWorker' in navigator))return go();
navigator.serviceWorker.getRegistration().then(function(r){if(!r)return go();
r.update().then(function(){var w=r.installing||r.waiting;if(!w)return setTimeout(go,800);
w.addEventListener('statechange',function(){if(w.state==='activated')go()});setTimeout(go,6000)}).catch(go)}).catch(go)})();
