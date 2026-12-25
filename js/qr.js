import qrcode from '../vendor/qrcode.mjs';

/** QR-Code als Bild-URL. Stufe Q verträgt Kratzer auf dem Etikett. */
export function qrDataUrl(text) {
  const qr = qrcode(0, 'Q');
  qr.addData(text);
  qr.make();
  return qr.createDataURL(8, 32);
}
