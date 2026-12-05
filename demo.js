const form = document.querySelector('#demo-form');
const output = document.querySelector('#result');
const status = document.querySelector('#demo-status');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const source = document.querySelector('#source').value;
  const operation = document.querySelector('#operation').value;
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    let result;
    switch (operation) {
      case 'format': result = JSON.stringify(JSON.parse(source), null, 2); break;
      case 'minify': result = JSON.stringify(JSON.parse(source)); break;
      case 'base64': result = btoa(Array.from(new TextEncoder().encode(source), byte => String.fromCharCode(byte)).join('')); break;
      case 'uri': result = encodeURIComponent(source); break;
      case 'sha': result = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source))), byte => byte.toString(16).padStart(2, '0')).join(''); break;
      default: throw new Error('Select an operation.');
    }
    output.value = result;
    status.textContent = 'Done.';
  } catch {
    output.value = '';
    status.textContent = 'The operation could not process this input.';
  } finally {
    button.disabled = false;
  }
});
