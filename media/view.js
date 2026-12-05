(() => {
  const vscode = acquireVsCodeApi();
  const byId = id => document.getElementById(id);
  const post = (type, fields = {}) => vscode.postMessage({ type, ...fields });
  const view = document.body.dataset.view;
  const status = byId('status');
  function setStatus(text, error = false) {
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('error', error);
  }
  if (view === 'dashboard') {
    let model;
    let mode = '';
    const search = byId('search'), category = byId('category'), list = byId('actions');
    function render() {
      if (!model) return;
      const selected = category.value;
      const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      byId('workspace').textContent = model.workspace + (model.language ? ' · ' + model.language : '') + (model.trusted ? '' : ' · Restricted Mode');
      const ids = mode ? model[mode] : null;
      const rows = model.actions.filter(action => {
        const haystack = (action.label + ' ' + action.category + ' ' + action.keywords).toLowerCase();
        return (!ids || ids.includes(action.id)) && (!selected || selected === action.category) && terms.every(term => haystack.includes(term));
      });
      if (ids) rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      const focused = list.contains(document.activeElement) ? document.activeElement.dataset.focus : '';
      list.replaceChildren();
      for (const action of rows) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.className = 'action';
        button.dataset.focus = 'run-' + action.id;
        button.textContent = action.label;
        button.disabled = action.trust === true && !model.trusted;
        button.onclick = () => post('run', { id: action.id });
        const caption = document.createElement('small');
        caption.textContent = action.category + (button.disabled ? ' · Requires workspace trust' : '');
        button.append(caption);
        const star = document.createElement('button');
        star.className = 'star';
        star.dataset.focus = 'star-' + action.id;
        const saved = model.favorites.includes(action.id);
        star.textContent = saved ? '★' : '☆';
        star.setAttribute('aria-pressed', String(saved));
        star.setAttribute('aria-label', (saved ? 'Remove favorite: ' : 'Add favorite: ') + action.label);
        star.onclick = () => post('favorite', { id: action.id });
        item.append(button, star);
        list.append(item);
      }
      if (focused) list.querySelector('[data-focus="' + focused + '"]')?.focus();
      setStatus(rows.length ? '' : 'No matching tools.');
    }
    for (const key of ['favorites', 'recent']) {
      byId(key).onclick = () => {
        mode = mode === key ? '' : key;
        for (const id of ['favorites', 'recent']) byId(id).setAttribute('aria-pressed', String(mode === id));
        render();
      };
    }
    search.oninput = render;
    category.onchange = render;
    window.addEventListener('message', ({ data }) => {
      if (data.type !== 'dashboard') return;
      model = data;
      if (category.options.length === 1) {
        for (const label of new Set(data.actions.map(action => action.category))) category.append(new Option(label, label));
      }
      render();
    });
  } else if (view === 'preview') {
    window.addEventListener('message', ({ data }) => {
      if (data.type === 'preview') byId('frame').srcdoc = data.html;
    });
    byId('width').onchange = () => { byId('frame').className = byId('width').value; };
  } else {
    const form = byId('form');
    const fields = () => Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value)]));
    form.onsubmit = event => {
      event.preventDefault();
      const values = fields();
      if (view === 'api' && !form.reportValidity()) return;
      post('execute', values);
    };
    for (const id of ['copy', 'open', 'cancel', 'selection', 'compare', 'saveRequest', 'loadRequest', 'deleteRequest', 'saveToken', 'clearToken']) {
      if (byId(id)) byId(id).onclick = () => post(id, fields());
    }
    byId('operation')?.addEventListener('change', () => {
      const regex = byId('operation').value === 'regex';
      byId('regex').hidden = !regex;
      for (const field of byId('regex').querySelectorAll('input')) field.disabled = !regex;
    });
    window.addEventListener('message', ({ data }) => {
      const out = byId('output');
      switch (data.type) {
        case 'init':
          if (view === 'workbench') {
            for (const [key, label] of data.value.operations) byId('operation').append(new Option(label, key));
            byId('input').value = data.value.input;
          }
          break;
        case 'selection': if (byId('input')) byId('input').value = data.value; break;
        case 'status': setStatus(data.text); break;
        case 'error': setStatus(data.text, true); break;
        case 'busy':
          byId('execute').disabled = data.value;
          byId('cancel').disabled = !data.value;
          if (data.value) {
            out.textContent = '';
            byId('copy').disabled = true;
            byId('open').disabled = true;
            setStatus('Working…');
          }
          break;
        case 'result':
          out.textContent = data.text;
          byId('copy').disabled = false;
          byId('open').disabled = false;
          setStatus('Done.');
          break;
        case 'custom':
          if (data.action === 'loadRequest' && data.value) {
            for (const [key, value] of Object.entries(data.value)) {
              const field = form.elements.namedItem(key);
              if (field?.type === 'checkbox') field.checked = false;
              else if (field) field.value = value;
            }
            setStatus('Request loaded.');
          } else if (typeof data.value === 'string' && data.value) setStatus(data.value);
          break;
      }
    });
  }
  post('ready');
})();
