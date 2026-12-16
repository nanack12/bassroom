import { cp, rm, stat } from 'node:fs/promises';
const source = new URL('../dist/', import.meta.url);
const target = new URL('./www/', import.meta.url);
await stat(new URL('./index.html', source));
await rm(target, { recursive: true, force: true });
await cp(source, target, { recursive: true });
console.log('Web production assets copied to the Capacitor app.');
