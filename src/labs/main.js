import { buildLab1 } from './lab1.js';
import { buildLab2 } from './lab2.js';
import { buildLab3 } from './lab3.js';
import { buildLab4 } from './lab4.js';
import { buildLab5 } from './lab5.js';
import { buildLab6 } from './lab6.js';

const params = new URLSearchParams(location.search);
const lab = params.get('lab') || '4';
const view = params.get('view') || '';

if (lab === '1') buildLab1(view || 'trs', params);
else if (lab === '2') buildLab2(view || 'modes', params);
else if (lab === '3') buildLab3(view || 'dual', params);
else if (lab === '4') buildLab4(view || 'mesh');
else if (lab === '5') buildLab5(view || 'materials');
else if (lab === '6') buildLab6(view || 'filter');
