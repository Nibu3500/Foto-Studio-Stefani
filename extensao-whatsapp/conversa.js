(() => {
  let host, panel, contactKey;
  const phonePattern = /^\+?[\d\s().-]{10,23}$/;
  function contact() {
    const main = document.querySelector('#main');
    const header = main?.querySelector('header');
    const label = header?.querySelector('[data-testid="conversation-info-header-chat-title"], span[dir="auto"][title], span[dir="auto"]');
    const name = (label?.getAttribute('title') || label?.textContent || '').trim();
    if (!name || !header) return null;
    const ids = new Set();
    for (const node of main.querySelectorAll('[data-id]')) {
      const match = /^(?:true|false)_([^_]+)_/.exec(node.dataset.id);
      if (match) ids.add(match[1]);
    }
    if ([...ids].some(id => /@(?:g\.us|broadcast|newsletter)$/.test(id))) return null;
    const direct = ids.size === 1 && /^(\d{10,15})@c\.us$/.exec([...ids][0]);
    const phone = phonePattern.test(name) ? name : direct ? '+' + direct[1] : '';
    return {header, name, phone, key:name + '|' + ([...ids][0] || '')};
  }
  function close() { panel?.remove(); panel = null; }
  async function open(trigger) {
    if (panel) { close(); return; }
    const c = contact();
    if (!c) return;
    contactKey = c.key;
    panel = document.createElement('div');
    const overlay = panel.attachShadow({mode:'open'});
    overlay.append(host.shadowRoot.querySelector('style').cloneNode(true));
    const box = document.createElement('dialog');
    box.setAttribute('aria-label','Criar OS');
    overlay.append(box);
    document.body.append(panel);
    box.addEventListener('cancel', close);
    box.innerHTML = '<form><strong>Criar OS</strong><label>Cliente<input name="client" required maxlength="90"></label><label>Telefone com DDD<input name="phone" type="tel" required></label><label>Serviço<select required disabled></select></label><small>Status inicial · Aguardando o cliente</small><p role="status">Buscando serviços…</p><footer><button type="button">Fechar</button><button class="primary" type="submit" disabled>Criar OS</button></footer></form>';
    const form = box.querySelector('form'), service = form.querySelector('select');
    const submit = form.querySelector('[type=submit]'), info = form.querySelector('p');
    form.elements.client.value = c.name;
    form.elements.phone.value = c.phone;
    box.showModal();
    const pos = trigger.getBoundingClientRect();
    box.style.top = Math.min(pos.bottom + 6, Math.max(4, innerHeight-365)) + 'px';
    box.style.left = Math.max(4, Math.min(pos.left, innerWidth-314)) + 'px';
    const requestId = crypto.randomUUID();
    form.querySelector('[type=button]').onclick = close;
    try {
      const list = await chrome.runtime.sendMessage({type:'services'});
      if (list?.error || !list?.services?.length) throw Error(list?.error || 'Nenhum serviço disponível.');
      service.add(new Option('Selecione…',''));
      list.services.forEach(s => service.add(new Option(s,s)));
      service.disabled = submit.disabled = false;
      info.textContent = c.phone ? '' : 'O WhatsApp ocultou o número. Informe o telefone para continuar.';
    } catch (e) { info.textContent = e.message; }
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled || contact()?.key !== c.key) return;
      submit.disabled = true;
      info.textContent = 'Salvando no sistema…';
      try {
        const reply = await chrome.runtime.sendMessage({type:'create',id:requestId,client:form.elements.client.value,
          phone:form.elements.phone.value,service:service.value});
        if (!reply?.number) throw Error(reply?.error || 'Confira a lista de OS antes de repetir.');
        info.textContent = 'OS #' + reply.number + ' criada · Aguardando o cliente';
        submit.hidden = true;
        for (const input of form.querySelectorAll('input,select')) input.disabled = true;
      } catch (e) { info.textContent = e.message; submit.disabled = false; }
    };
  }
  function update() {
    const c = contact();
    if (panel && c?.key !== contactKey) close();
    if (!c) { host?.remove(); return; }
    if (host?.parentElement === c.header) return;
    host = document.createElement('div');
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = '<style>:host{display:inline-flex;align-items:center;font:14px system-ui;color:#21192d}button,input,select{font:inherit}button{border:0;border-radius:8px;padding:7px 12px;cursor:pointer}.primary{background:#702fbd;color:white;font-weight:650}button:disabled{opacity:.55}dialog{position:fixed;margin:0;padding:0;border:0;inset:auto;background:transparent;overflow:visible;color:#21192d}dialog::backdrop{background:#0003}form{box-sizing:border-box;width:min(305px,96vw);max-height:90vh;overflow:auto;padding:16px;border:1px solid #ddd;border-radius:14px;background:white;color:#21192d;box-shadow:0 8px 30px #0003;display:grid;gap:9px}strong{font-size:18px}label{display:grid;gap:3px;font-size:13px}input,select{border:1px solid #bbb;border-radius:6px;padding:6px;color:#21192d;background:white}p{margin:0;font-size:13px}footer{display:flex;justify-content:flex-end;gap:8px}</style><button class="primary" type="button">+ Criar OS</button>';
    const b = root.querySelector('button');
    b.onclick = event => { event.stopPropagation(); open(b); };
    c.header.append(host);
  }
  let queued = false;
  new MutationObserver(() => {
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); }
  }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title']});
  update();
})();
