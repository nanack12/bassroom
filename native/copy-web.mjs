import { cp, mkdir, stat } from 'node:fs/promises';
const source = new URL('../dist/', import.meta.url);
const target = new URL('./www/', import.meta.url);
await stat(new URL('./index.html', source));
await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true, force: true });
console.log('Web production assets copied to the Capacitor app.');
