async function showAccount() {
  const response = await fetch('./api/auth/session');
  if (!response.ok) throw new Error();
  const session = await response.json();
  document.querySelector('#data-export').hidden = !session.signedIn;
  document.querySelector('#operations-link').hidden = !session.adminAllowed;
  const failed = new URLSearchParams(location.search).get('signin') === 'failed';
  document.querySelector('#signin').hidden = !session.googleEnabled || session.signedIn;
  document.querySelector('#signout').hidden = !session.googleSession;
  document.querySelector('#status').textContent = session.signedIn
    ? 'Signed in. Open Sync in the market workspace to save or load watchlists, notes, and paper fills.'
    : failed ? 'Google sign-in did not finish. Try again.'
    : session.googleEnabled ? 'Sign in to sync your watchlist, research notes, and paper fills across devices.'
    : 'Google sign-in is unavailable on this deployment.';
}
window.addEventListener('pageshow', () => showAccount().catch(() => {
  document.querySelector('#status').textContent = 'Account service unavailable. Please retry.';
}));
