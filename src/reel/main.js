// Home page entry (since 2026-12-24): the dot reel. The earlier 3D page (src/main.js + src/template.html) is kept but not built.
import { startReel } from './engine.ts';

const root = document.getElementById('reel');
if (root) startReel(root);
