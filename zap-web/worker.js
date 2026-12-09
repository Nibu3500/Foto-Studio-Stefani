chrome.runtime.onMessageExternal.addListener((request, sender, respond) => {
  if (sender.frameId !== 0 || request?.action !== 'open-chat') return;
  const origin = new URL(sender.url);
  if (origin.hostname === 'nibu3500.github.io' && !origin.pathname.startsWith('/Foto-Studio-Stefani/')) return;
  if (!/^\d{8,15}$/.test(request.phone) || typeof request.text !== 'string') return;

  async function openChat() {
    const tabs = await chrome.tabs.query({url: 'https://web.whatsapp.com/*'});
    const tab = tabs.find(item => item.windowId === sender.tab?.windowId) || tabs[0];
    if (!tab) return {ok: false, reason: 'closed'};
    const url = new URL('https://web.whatsapp.com/send');
    url.searchParams.set('phone', request.phone);
    if (request.text) url.searchParams.set('text', request.text);
    await chrome.tabs.update(tab.id, {active: true, url: url.href});
    await chrome.windows.update(tab.windowId, {focused: true});
    return {ok: true};
  }
  openChat().then(respond, () => respond({ok: false, reason: 'unavailable'}));
  return true;
});
