const paths = {
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8.5 12l2.5 2.5 5-5',
  help:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .3-1 2.2 M12 17v.1',
  upload:'M12 15V3m-5 5 5-5 5 5 M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  paste:'M9 5H6Q4 5 4 7v13q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-3M9 3h6v4H9z M9 12h6m-6 5h5',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  shelf:'M3 4h5v16H3zM8 4h5v16H8z M14 5l4-1 4 15-4 1z M4 8h3',
  meter:'M12 2a10 10 0 1 0 10 10H12z M16 2.8a10 10 0 0 1 5.2 5.2H16z',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  bin:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  search:'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0m-2 5 6 6',
  x:'M6 6l12 12M6 18 18 6',
  check:'M4 12l5 5L20 6',
  next:'M9 5l7 7-7 7',
  compare:'M4 8h16l-4-4M20 16H4l4 4',
  alert:'M12 3 1.5 21h21z M12 10v4m0 3v.1',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0',
  moon:'M13 3a9 9 0 1 0 8 10A7 7 0 0 1 13 3z',
  peak:'M2 19l7-14 4 7 3-5 6 12z M6 12h7',
  gem:'M3 9l5-6h8l5 6-9 12zM3 9h18M9 9l3 12 3-12-3-6z'
};

export function glyph(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path = document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','glyph');
  path.setAttribute('d',paths[name]);
  svg.append(path);
  return svg;
}

// Small decorative landscape stamps, drawn using a fixed palette and shapes only.
const stamps = [
  ['#5d54be','#a5c0f7','#d0f7fb','#7852b7','#34296b',
    'M0 32h6v-4h6v-5h4v-4h5v5h4v5h6v4h5v-5h6v-4h6v24H0Z',
    'M0 30h6v5h5v3h6v4h12v-4h6v-4h6v-3h7v17H0Z'],
  ['#096b85','#80f1c5','#ddffe0','#209390','#0b425b',
    'M0 33 16 12 24 26 34 17 48 32V48H0Z',
    'M0 38 5 37 2 37 7 24 12 37 9 37 14 40 24 40 36 34 33 34 40 17 45 34 43 34 48 36V48H0Z'],
  ['#935bd1','#c5d6fa','#e7fbfd','#9561d0','#512f77',
    'M0 31 12 27 21 32 26 30 34 31 48 24V48H0Z',
    'M0 35 48 38V48H0Z M15 37V9h2v28z M14 12 3 31h11z M18 14 28 32H18Z M5 34H30L25 40H11Z'],
  ['#303593','#8ebdff','#eaf1fd','#5e66c5','#222854',
    'M0 39V26h7v-8h8v8h6v-4h4v12h8v-6h9v-4h6v24H0Z',
    'M0 48V33h8v5h8v-6h8v9h3v-8h4v-8h2v-9h2v9h3v9h6v-4h4v18Z'],
  ['#673392','#c299f1','#dce6fc','#7750a5','#432257',
    'M0 39 14 25 22 31 36 21 48 33V48H0Z',
    'M0 42 14 37 32 39 48 28V48H0Z M10 38V13h8V8h5v5h7v4H14v6h13v5H14v10Z']
];

export function stamp(n) {
  const [top,bottom,sun,back,front,far,near] = stamps[n % stamps.length];
  const tile = document.createElement('span');
  tile.className = 'tile';
  tile.setAttribute('aria-hidden','true');
  tile.style.background = 'linear-gradient('+top+', '+bottom+' 71%)';
  // No imported fields are interpolated into SVG markup.
  tile.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="32" cy="17" r="9" fill="'+sun+'"/>' +
    '<path fill="'+back+'" d="'+far+'"/><path fill="'+front+'" d="'+near+'"/>' +
    '<path fill="#fff" d="M8 10h2v2H8zm10-5h2v2h-2zm21 1h2v2h-2z"/></svg>';
  return tile;
}
