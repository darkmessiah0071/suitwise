// After the Chrome Web Store approves Suitwise, change false to true and publish again.
'use strict';
const LIVE = false;
const STORE = 'https://chromewebstore.google.com/detail/fpcphjhppkbnecfnnaflmbeoaacaopca';
document.querySelectorAll('.get').forEach(p => {
  const a = document.createElement(LIVE ? 'a' : 'span');
  a.className = LIVE ? 'cta' : 'soon';
  a.textContent = LIVE ? 'Add Suitwise to Chrome' : 'Coming soon to the Chrome Web Store';
  if (LIVE) a.href = STORE;
  p.append(a);
});
