/** Baut ein Element. Texte landen immer als Textknoten, nie als HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key in el && key !== 'list') el[key] = value;
    else el.setAttribute(key, value);
  }
  el.append(...children.flat().filter((child) => child != null && child !== false));
  return el;
}

let toastTimer;

export function toast(message, actionLabel, action) {
  const host = document.getElementById('toast');
  clearTimeout(toastTimer);
  const hide = () => host.replaceChildren();
  host.replaceChildren(h('div', { class: 'toast' },
    h('span', {}, message),
    actionLabel && h('button', { type: 'button', onclick: () => { hide(); action(); } }, actionLabel)));
  toastTimer = setTimeout(hide, actionLabel ? 8000 : 4000);
}

export function openDialog(title, ...content) {
  const dialog = h('dialog', {}, h('h2', {}, title), ...content);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/** Verkleinert ein Foto, damit Speicher und Sicherungsdatei klein bleiben. */
export async function shrinkPhoto(file, maxSide = 900) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = h('canvas', {
    width: Math.round(bitmap.width * scale),
    height: Math.round(bitmap.height * scale),
  });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.7);
}
