const login = document.querySelector('#login');
const logout = document.querySelector('#logout');
const state = document.querySelector('#state');
let magic;
async function refresh() {
  const connected = await magic.user.isLoggedIn();
  const info = connected ? await magic.user.getInfo() : null;
  state.textContent = connected ? 'Ethereum address · ' + info.publicAddress : 'Enter your email to sign in.';
  login.hidden = connected;
  logout.hidden = !connected;
}
async function initialize() {
  const config = await (await fetch('./api/wallet/config')).json();
  if (!config.publishableKey) throw new Error();
  await new Promise((resolve, reject) => {
    const sdk = document.createElement('script');
    sdk.src = './wallet-sdk.js';
    sdk.onload = resolve;
    sdk.onerror = reject;
    document.head.append(sdk);
  });
  magic = new window.Magic(config.publishableKey);
  await refresh();
}
initialize().catch(() => { state.textContent = 'Email wallet access is unavailable on this deployment.'; });
login.addEventListener('submit', async event => {
  event.preventDefault();
  login.querySelector('button').disabled = true;
  try {
    state.textContent = 'Check your email for the sign-in code.';
    await magic.auth.loginWithEmailOTP({ email: login.elements.email.value.trim() });
    await refresh();
  } catch { state.textContent = 'Sign-in did not finish. You can try again.'; }
  finally { login.querySelector('button').disabled = false; }
});
logout.addEventListener('click', async () => {
  logout.disabled = true;
  try { await magic.user.logout(); await refresh(); }
  catch { state.textContent = 'Could not confirm sign-out. Please retry.'; }
  finally { logout.disabled = false; }
});
document.querySelector('#launch').addEventListener('click', event => {
  const frame = document.createElement('iframe');
  frame.title = 'Thirdweb crypto swap';
  frame.src = 'https://thirdweb.com/bridge/swap-widget';
  document.querySelector('#exchange').replaceChildren(frame);
  event.currentTarget.hidden = true;
});
