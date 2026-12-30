// Invite links and QR codes from the app open /?join=LINIS-XXXX-XXXX-XXXX-XXXX.
// The page can't join for you, so it shows the code to type into the app.
{
  const key = (new URLSearchParams(location.search).get('join') || '').trim().toUpperCase();
  if (/^LINIS(-[2-9A-HJ-NP-Z]{4}){4}$/.test(key)) {
    const button = document.getElementById('join-copy');
    document.getElementById('join-key').textContent = key;
    document.getElementById('join').hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(key);
        button.textContent = 'Copied';
      } catch {
        getSelection().selectAllChildren(document.getElementById('join-key'));
        button.textContent = 'Selected';
      }
    });
  }
}
