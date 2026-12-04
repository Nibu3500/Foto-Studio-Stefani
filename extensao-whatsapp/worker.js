const systemPath = '/Foto-Studio-Stefani/';
async function inSystem(request) {
  const origin = 'https://nibu3500.github.io';
  const tabs = (await chrome.tabs.query({url: origin + systemPath + '*'}))
    .filter(tab => [systemPath, systemPath + 'index.html'].includes(new URL(tab.url).pathname));
  if (tabs.length !== 1) throw Error('Deixe uma única aba do sistema Foto Studio Stefani aberta e entre com seu login.');
  const [response] = await chrome.scripting.executeScript({
    target: {tabId: tabs[0].id}, world: 'MAIN', func: studioOrder, args: [request]
  });
  if (!response?.result) throw Error('Confira a sincronização e a lista de OS no sistema.');
  return response.result;
}

async function studioOrder(request) {
  try {
    const system = window.studioPilotBridge;
    const cloud = window.studioCloudPilot;
    if (!cloud?.isSynced() || !system) throw Error('Entre no sistema e aguarde a sincronização.');
    const data = system.get();
    const clean = s => s.trim().toLocaleLowerCase('pt-BR');
    const hidden = new Set([...(data.settings.disabledServices || []),
      ...Object.keys(data.settings.renamedServices || {})].map(clean));
    const services = [...new Set([...data.settings.services, ...data.orders.flatMap(o =>
      o.items?.length ? o.items.map(i => i.service) : [o.service])])]
      .filter(s => s && !hidden.has(clean(s))).sort((a,b) => a.localeCompare(b,'pt-BR'));
    if (request.type === 'services') return {services};
    if (!services.includes(request.service)) throw Error('Selecione um serviço ativo no sistema.');
    if (!/^[\w-]{36}$/.test(request.id)) throw Error('Abra novamente o cadastro.');
    const key = 'stefani-wa:' + request.id;
    const digits = s => String(s || '').replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
    const phone = digits(request.phone);
    if (!/^[1-9]\d{9,10}$/.test(phone)) throw Error('Confira o telefone com DDD.');
    const known = data.orders.slice().reverse().find(o => digits(o.phone) === phone && o.client);
    const client = known?.client || request.client.trim();
    if (!client || client.length > 90) throw Error('Confira o nome do cliente.');
    let number = Number(sessionStorage.getItem(key));
    const matches = o => o.number === number && digits(o.phone) === phone && o.service === request.service;
    if (number) {
      if (data.orders.some(matches)) return {number};
      throw Error('Confira a tentativa anterior na lista de OS antes de criar outra.');
    }
    if (system.isEditing()) throw Error('Conclua a edição aberta no sistema e tente novamente.');
    const el = s => document.querySelector(s);
    if (!el('[data-action="new-os"]')) el('[data-nav="os"]')?.click();
    el('[data-action="new-os"]')?.click();
    const form = el('#modalForm');
    if (!form?.querySelector('.v6-i-service')) throw Error('Abra a lista de OS no sistema e tente novamente.');
    try {
      el('#oClient').value = client;
      el('#oPhone').value = phone;
      el('.v6-i-service').value = request.service;
      el('#oStatus').value = 'Aguardando cliente';
      if (!el('#oStatus').value) throw Error('O status Aguardando cliente precisa estar ativo.');
      number = Number(el('#oNumber').value);
      sessionStorage.setItem(key, String(number));
      form.requestSubmit();
      if (form.isConnected) {
        sessionStorage.removeItem(key);
        throw Error(el('#toastRoot')?.textContent || 'Confira os campos da OS.');
      }
    } finally {
      if (form.isConnected) el('#cancelModal')?.click();
    }
    const end = Date.now() + 15000;
    while (!cloud.isSynced() && Date.now() < end) await new Promise(resolve => setTimeout(resolve,250));
    if (!cloud.isSynced() || !system.get().orders.some(matches))
      throw Error('Envio sem confirmação. Confira a OS #' + number + ' no sistema.');
    return {number};
  } catch (e) { return {error: e.message}; }
}

chrome.runtime.onMessage.addListener((request,sender,respond) => {
  if (sender.url?.startsWith('https://web.whatsapp.com/') &&
      ['services','create'].includes(request?.type)) {
    inSystem(request).then(respond, e => respond({error:e.message}));
    return true;
  }
});
