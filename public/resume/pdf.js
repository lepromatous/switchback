// Draws a resume as a PDF: real, selectable text in fonts every PDF reader has, written in the order a person reads it.
// Made here on the person's own device, with nothing sent anywhere.

const WIDE = 612; // US Letter, in points
const TALL = 792;

// How wide each letter is, four digits each, for character codes 32 to 255.
const FONTS = {
  sans: [
    'Helvetica',
    '02780278035505560556088906670191033303330389058402780333027802780556055605560556055605560556055605560556027802780584058405840556101506670667072207220667061107780722027805000667055608330722077806670778072206670611072206670944066706670611027802780278046905560333055605560500055605560278055605560222022205000222083305560556055605560333050002780556050007220500050005000334026003340584035005560350022205560333100005560556033310000667033310000350061103500350022202220333033303500556100003331000050003330944035005000667027803330556055605560556026005560333073703700556058403330737033304000584033303330333055605370278033303330365055608340834083406110667066706670667066706671000072206670667066706670278027802780278072207220778077807780778077805840778072207220722072206670667061105560556055605560556055608890500055605560556055602780278027802780556055605560556055605560556058406110556055605560556050005560500',
  ],
  sansBold: [
    'Helvetica-Bold',
    '02780333047405560556088907220238033303330389058402780333027802780556055605560556055605560556055605560556033303330584058405840611097507220722072207220667061107780722027805560722061108330722077806670778072206670611072206670944066706670611033302780333058405560333055606110556061105560333061106110278027805560278088906110611061106110389055603330611055607780556055605000389028003890584035005560350027805560500100005560556033310000667033310000350061103500350027802780500050003500556100003331000055603330944035005000667027803330556055605560556028005560333073703700556058403330737033304000584033303330333061105560278033303330365055608340834083406110722072207220722072207221000072206670667066706670278027802780278072207220778077807780778077805840778072207220722072206670667061105560556055605560556055608890556055605560556055602780278027802780611061106110611061106110611058406110611061106110611055606110556',
  ],
  serif: [
    'Times-Roman',
    '02500333040805000500083307780180033303330500056402500333025002780500050005000500050005000500050005000500027802780564056405640444092107220667066707220611055607220722033303890722061108890722072205560722066705560611072207220944072207220611033302780333046905000333044405000444050004440333050005000278027805000278077805000500050005000333038902780500050007220500050004440480020004800541035005000350033305000444100005000500033310000556033308890350061103500350033303330444044403500500100003330980038903330722035004440722025003330500050005000500020005000333076002760500056403330760033304000564030003000333050004530250033303000310050007500750075004440722072207220722072207220889066706110611061106110333033303330333072207220722072207220722072205640722072207220722072207220556050004440444044404440444044406670444044404440444044402780278027802780500050005000500050005000500056405000500050005000500050005000500',
  ],
  serifBold: [
    'Times-Bold',
    '02500333055505000500100008330278033303330500057002500333025002780500050005000500050005000500050005000500033303330570057005700500093007220667072207220667061107780778038905000778066709440722077806110778072205560667072207221000072207220667033302780333058105000333050005560444055604440333050005560278033305560278083305560500055605560444038903330556050007220500050004440394022003940520035005000350033305000500100005000500033310000556033310000350066703500350033303330500050003500500100003331000038903330722035004440722025003330500050005000500022005000333074703000500057003330747033304000570030003000333055605400250033303000330050007500750075005000722072207220722072207221000072206670667066706670389038903890389072207220778077807780778077805700778072207220722072207220611055605000500050005000500050007220444044404440444044402780278027802780500055605000500050005000500057005000556055605560556050005560500',
  ],
};
const NAMES = Object.keys(FONTS);

// Where a PDF's built-in alphabet keeps the letters and marks that aren't in Latin-1.
const EXTRA = '€\u0000‚ƒ„…†‡ˆ‰Š‹Œ\u0000Ž\u0000\u0000‘’“”•–—˜™š›œ\u0000žŸ';
const NEAR = {
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  ı: 'i',
  '‑': '-',
  '−': '-',
  '→': '-',
  '●': '•',
  '▪': '•',
  '′': "'",
  '″': '"',
};
const codeOf = c => {
  const n = c.codePointAt(0);
  if ((n > 31 && n < 127) || (n > 160 && n < 256)) return n;
  if (/\s/.test(c)) return 32;
  const at = EXTRA.indexOf(c);
  return at >= 0 && n ? 128 + at : 0;
};
const encode = s =>
  [...s.normalize('NFC')].flatMap(c => {
    if (codeOf(c)) return codeOf(c);
    const plain = NEAR[c] ?? c.normalize('NFD').replace(/\p{M}/gu, '');
    return plain ? [...plain].map(x => codeOf(x) || 63) : [];
  });

/** Letters this kind of PDF can't show as typed, so the page can suggest the Word file instead. */
export const lost = s => [...new Set([...s.normalize('NFC')].filter(c => /\p{L}/u.test(c) && !codeOf(c)))];

const widthOf = (s, font, size) => encode(s).reduce((sum, n) => sum + +FONTS[font][1].slice((n - 32) * 4, (n - 32) * 4 + 4), 0) * (size / 1000); // prettier-ignore

function wrap(s, font, size, room) {
  const lines = [];
  let line = '';
  for (let word of s.split(' ')) {
    if (widthOf(line ? line + ' ' + word : word, font, size) <= room) {
      line = line ? line + ' ' + word : word;
      continue;
    }
    if (line) lines.push(line);
    while (widthOf(word, font, size) > room && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && widthOf(word.slice(0, n), font, size) > room) n--;
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    line = word;
  }
  return line ? [...lines, line] : lines;
}

const BLACK = [0, 0, 0];
const GRAY = [0.3, 0.3, 0.3];
const BLUE = [0.07, 0.27, 0.6];
const STYLES = {
  plain: { fonts: ['sans', 'sansBold'], ink: BLACK, soft: BLACK, name: 20 },
  classic: { fonts: ['serif', 'serifBold'], ink: BLACK, soft: BLACK, name: 23, center: true, rule: true, caps: true, sameLine: true, bigger: 0.7 }, // prettier-ignore
  modern: { fonts: ['sans', 'sansBold'], ink: BLUE, soft: GRAY, name: 25, rule: true, sameLine: true },
  side: { fonts: ['sans', 'sansBold'], ink: BLUE, soft: GRAY, name: 25, sameLine: true, side: true },
};

/** Lays blocks out in one column. Gives back pages, each a list of drawing steps. */
function flow(blocks, style, size, box, tight) {
  const [regular, bold] = style.fonts;
  const pages = [[]];
  let y = box.top;
  const lead = size * (tight ? 1.22 : 1.32);
  const page = () => pages.at(-1);
  const newPage = () => {
    pages.push([]);
    y = TALL - 54;
  };
  const text = (s, font, big, color, x) => page().push({ s, font, size: big, color, x, y });
  const room = box.wide;
  const need = tall => y - tall < box.bottom && newPage();

  blocks.forEach((b, i) => {
    const next = blocks[i + 1];
    if (b.type === 'name' || b.type === 'title') {
      const big = b.type === 'name' ? style.name : size + 2;
      for (const line of wrap(b.text, bold, big, room)) {
        y -= big * 1.12;
        text(
          line,
          bold,
          big,
          b.type === 'name' ? style.ink : style.soft,
          style.center ? box.x + (room - widthOf(line, bold, big)) / 2 : box.x,
        );
      }
      if (b.text) y -= 3;
    } else if (b.type === 'contact') {
      // whole items stay together: a phone number is never split over two lines
      let line = '';
      const lines = [];
      for (const item of b.items) {
        const more = line ? `${line} | ${item}` : item;
        if (line && widthOf(more, regular, size) > room) {
          lines.push(line);
          line = item;
        } else line = more;
      }
      for (const one of [...lines, line]) {
        y -= lead;
        text(one, regular, size, style.soft, style.center ? box.x + (room - widthOf(one, regular, size)) / 2 : box.x);
      }
    } else if (b.type === 'head') {
      need(size * 5.5); // a heading never sits alone at the bottom of a page
      y -= size * (tight ? 1.8 : 2.15);
      const big = size + 1.5;
      text(style.caps ? b.text.toUpperCase() : b.text, bold, big, style.ink, box.x);
      if (style.rule) page().push({ rule: true, x: box.x, y: y - 4, wide: room, color: style.ink });
      y -= style.rule ? 5 : 1;
    } else if (b.type === 'entry') {
      need(lead * (next?.type === 'line' ? 3.6 : 2.4));
      y -= blocks[i - 1]?.type === 'head' ? 1 : size * (b.small ? 0.3 : 0.62);
      const dated = style.sameLine && b.dates && !box.narrow ? widthOf(b.dates, regular, size) + 14 : 0;
      wrap(b.title, bold, size, room - dated).forEach((line, n) => {
        y -= lead;
        text(line, bold, size, BLACK, box.x);
        if (dated && !n) text(b.dates, regular, size, style.soft, box.x + room - dated + 14);
      });
      const under = [b.place, !dated && b.dates].filter(Boolean).join(' | ');
      for (const line of under ? wrap(under, regular, size, room) : []) {
        y -= lead;
        text(line, regular, size, style.soft, box.x);
      }
      y -= 1.5;
    } else {
      const dot = b.type === 'line' && !box.narrow;
      const lines = wrap(b.text, regular, size, room - (dot ? 13 : 0));
      if (lines.length < 4) need(lead * lines.length);
      lines.forEach((line, n) => {
        need(lead);
        y -= lead;
        if (dot && !n) text('•', regular, size, BLACK, box.x + 2);
        text(line, regular, size, BLACK, box.x + (dot ? 13 : 0));
      });
      y -= 1.5;
    }
  });
  return { pages, y };
}

const SIDE = new Set(['Education', 'Licenses and Certifications', 'Skills', 'Languages', 'Availability']);
function layout(blocks, look, size, tight) {
  const style = STYLES[look];
  const big = size + (style.bigger ?? 0);
  if (!style.side)
    return flow(blocks, style, big, { x: 54, wide: WIDE - 108, top: TALL - 48, bottom: 50 }, tight).pages;
  const first = blocks.findIndex(b => b.type === 'head');
  const top = first < 0 ? blocks : blocks.slice(0, first);
  const main = [];
  const side = [];
  let to = main;
  for (const b of first < 0 ? [] : blocks.slice(first)) {
    if (b.type === 'head') to = SIDE.has(b.text) ? side : main;
    to.push(b);
  }
  const head = flow(top, style, size, { x: 48, wide: WIDE - 96, top: TALL - 44, bottom: 50 });
  const left = flow(main, style, size, { x: 48, wide: 344, top: head.y - 2, bottom: 50 }, tight);
  const right = flow(side, style, size - 0.5, { x: 422, wide: 146, top: head.y - 2, bottom: 50, narrow: true }, tight);
  return Array.from({ length: Math.max(left.pages.length, right.pages.length) }, (_, i) => [
    ...(i ? [] : head.pages[0]),
    ...(right.pages[i]
      ? [{ rule: true, x: 407, y: 48, tall: (i ? TALL - 54 : head.y - 18) - 48, color: [0.8, 0.84, 0.9] }]
      : []),
    ...(left.pages[i] ?? []),
    ...(right.pages[i] ?? []),
  ]);
}

const n = x => +x.toFixed(2);
const string = s => '(' + encode(s).map(c => (c > 126 || c === 40 || c === 41 || c === 92 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c))).join('') + ')'; // prettier-ignore

/** Makes the file. If a slightly smaller letter saves a whole page, it uses that; never under 10 points. */
export function toPdf(blocks, look = 'plain') {
  const tries = [[11], [10.5], [10], [10, true]].map(x => layout(blocks, look, ...x));
  const pages = tries.find(p => p.length === tries.at(-1).length);
  const objects = [];
  const put = body => objects.push(body); // gives back the object's number
  put('<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>');
  put('');
  const name = blocks.find(b => b.type === 'name')?.text;
  put(`<< /Title ${string(name ? name + ' Resume' : 'Resume')} /Author ${string(name || '')} >>`);
  for (const f of NAMES) put(`<< /Type /Font /Subtype /Type1 /BaseFont /${FONTS[f][0]} /Encoding /WinAnsiEncoding >>`);
  const fonts = NAMES.map((_, i) => `/F${i} ${4 + i} 0 R`).join(' ');
  const kids = pages.map(steps => {
    const body = steps
      .map(d =>
        d.rule
          ? `${d.color.join(' ')} RG 0.8 w ${n(d.x)} ${n(d.y)} m ${n(d.x + (d.wide ?? 0))} ${n(d.y + (d.tall ?? 0))} l S`
          : `BT ${d.color.join(' ')} rg /F${NAMES.indexOf(d.font)} ${n(d.size)} Tf ${n(d.x)} ${n(d.y)} Td ${string(d.s)} Tj ET`,
      )
      .join('\n');
    const content = put(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
    return put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDE} ${TALL}] /Resources << /Font << ${fonts} >> >> /Contents ${content} 0 R >>`); // prettier-ignore
  });
  objects[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`;
  let out = '%PDF-1.4\n';
  const at = objects.map((body, i) => {
    const start = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return start;
  });
  const start = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(x => String(x).padStart(10, '0') + ' 00000 n \n').join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return { bytes: new TextEncoder().encode(out), pages: pages.length };
}
