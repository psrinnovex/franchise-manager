// Runs beside the app and searches a picture for the square code of an Aadhaar card. The picture stays on the phone.
import { slowQr } from './qr.js';
import { blank } from './codebox.js';
import './qrhard.js';
import '../vendor/jsqr.js';
onmessage = async e => { postMessage({ on: true }); try { const { pic } = e.data, c = blank(pic.width, pic.height); c.getContext('2d', { willReadFrequently: true }).drawImage(pic, 0, 0); pic.close(); postMessage({ r: await slowQr(c) }); } catch (x) { console.warn('qr', x); postMessage({ bad: true }); } };
