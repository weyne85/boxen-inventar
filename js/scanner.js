import { h } from './dom.js';
import { parseBoxId } from './links.js';

/** Zeigt das Kamerabild und meldet die erste erkannte Box. Gibt eine Stopp-Funktion zurück. */
export function startScanner(container, onBox) {
  let stopped = false;
  let stream;
  const status = h('p', { class: 'hint' }, 'QR-Code der Box vor die Kamera halten.');
  const video = h('video', { muted: true, playsInline: true, autoplay: true });
  container.append(video, status);

  const stop = () => {
    stopped = true;
    stream?.getTracks().forEach((track) => track.stop());
  };

  const fail = (message) => {
    video.remove();
    status.textContent = `${message} Du kannst den Code auch mit der normalen Kamera-App scannen.`;
  };

  (async () => {
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      fail('Dieser Browser kann hier keine QR-Codes lesen.');
      return;
    }
    try {
      const detector = new BarcodeDetector({ formats: ['qr_code'] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (stopped) return stop();
      video.srcObject = stream;
      await video.play();
      while (!stopped) {
        const codes = await detector.detect(video);
        const id = codes.map((code) => parseBoxId(code.rawValue)).find(Boolean);
        if (id && !stopped) {
          stop();
          navigator.vibrate?.(60);
          onBox(id);
          return;
        }
        if (codes.length) status.textContent = 'Dieser Code gehört zu keiner Box.';
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    } catch (error) {
      if (stopped) return;
      stop();
      fail(error.name === 'NotAllowedError' ? 'Kein Zugriff auf die Kamera.' : 'Die Kamera konnte nicht gestartet werden.');
    }
  })();

  return stop;
}
