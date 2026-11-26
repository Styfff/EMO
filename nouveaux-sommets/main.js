// Page contract: ?a=&b= renders the [a, b) stretch of the film clock (seconds).
import { setup, render } from './film.js';
const Q = new URLSearchParams(location.search);
const TL = setup(document.getElementById('c'));
const A = +(Q.get('a') ?? 0), Bn = +(Q.get('b') ?? TL.dur);
window.DUR = +(Bn - A).toFixed(3);
window.EV = TL.ev.filter(e => e.t >= A - 1e-6 && e.t < Bn).map(e => ({ ...e, t: +(e.t - A).toFixed(3) }));
window.render = t => render(t + A);
window.TEXTS = () => [];
window.READY = true;
