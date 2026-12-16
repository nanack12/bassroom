import { readFileSync } from 'node:fs';

export function chromeExtension() {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const icons = Object.fromEntries([16, 32, 48, 128].map(n => [n, `icons/${n}.png`]));
  const manifest = {
    manifest_version: 3,
    name: 'bassroom. — 베이스 튜너',
    version,
    minimum_chrome_version: '116',
    description: '4·5·6현 베이스를 작은 창에서 튜닝하세요. 마이크 신호는 기기에서만 분석하며 인터넷 연결이 필요 없습니다.',
    icons,
    action: { default_title: 'bassroom. 베이스 튜너 열기', default_icon: icons },
    background: { service_worker: 'launcher.js' },
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'none'; connect-src 'self'",
    },
  };
  return {
    name: 'bassroom-chrome',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(/\s*<(?:link rel="(?:manifest|apple-touch-icon)"|meta name="apple-mobile-)[^>]*>/g, '')
        .replace('</head>', '  <link rel="stylesheet" href="./window.css" />\n  </head>');
    },
    generateBundle() {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
      emit('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
      for (const file of ['launcher.js', 'window.css', ...Object.values(icons)])
        emit(file, readFileSync('extension/' + file));
      for (const file of ['audio-worklet.js', 'icon.svg', 'privacy.html'])
        emit(file, readFileSync('public/' + file));
    },
  };
}
