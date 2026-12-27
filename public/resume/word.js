// Writes a resume as a Word file, using Word's own headings and bullets so both people and hiring software can follow it.
import { xml, zip } from '../apply.js';

const BLUE = '12459A';
const STYLES = {
  plain: { font: 'Calibri', size: 22, ink: '000000', soft: '000000', name: 38 },
  classic: { font: 'Times New Roman', size: 23, ink: '000000', soft: '000000', name: 46, center: true, rule: true, caps: true, sameLine: true }, // prettier-ignore
  modern: { font: 'Calibri', size: 22, ink: BLUE, soft: '444444', name: 50, rule: true, sameLine: true },
};
const RIGHT = 10080; // the right margin, in twentieths of a point

const styles = s => {
  const font = `<w:rFonts w:ascii="${s.font}" w:hAnsi="${s.font}" w:eastAsia="${s.font}" w:cs="${s.font}"/>`;
  const center = s.center ? '<w:jc w:val="center"/>' : '';
  const make = (id, name, para, run, next = 'Normal') =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="${next}"/><w:qFormat/><w:pPr>${para}</w:pPr><w:rPr>${run}</w:rPr></w:style>`;
  const rule = s.rule ? `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="${s.ink}"/></w:pBdr>` : '';
  return `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr>${font}<w:sz w:val="${s.size}"/><w:szCs w:val="${s.size}"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="30" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${make(
    'Title', 'Title', `<w:spacing w:after="20"/>${center}`, `<w:b/><w:color w:val="${s.ink}"/><w:sz w:val="${s.name}"/>`,
  )}${make('Subtitle', 'Subtitle', `<w:spacing w:after="20"/>${center}`, `<w:b/><w:color w:val="${s.soft}"/><w:sz w:val="${s.size + 4}"/>`)}${make(
    'Contact', 'Contact', `<w:spacing w:after="40"/>${center}`, `<w:color w:val="${s.soft}"/>`,
  )}${make(
    'Heading1', 'heading 1', `<w:keepNext/>${rule}<w:spacing w:before="220" w:after="70"/><w:outlineLvl w:val="0"/>`, `<w:b/>${s.caps ? '<w:caps/>' : ''}<w:color w:val="${s.ink}"/><w:sz w:val="${s.size + 4}"/>`,
  )}${make(
    'Heading2', 'heading 2', `<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="${RIGHT}"/></w:tabs><w:spacing w:before="110" w:after="0"/><w:outlineLvl w:val="1"/>`, '<w:b/>',
  )}${make('Place', 'Place', '<w:keepNext/>', `<w:color w:val="${s.soft}"/>`)}${make(
    'ListBullet', 'List Bullet', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:ind w:left="300" w:hanging="220"/>', '', 'ListBullet',
  )}</w:styles>`; // prettier-ignore
};

// Said on each line as well as in the style, because simple readers only look at the line.
const BULLET = '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>';
const NUMBERS =
  '<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="300" w:hanging="220"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';

/** Makes the file. Two columns need a table in Word, which hiring software can scramble, so that look is PDF only. */
export function toWordFile(blocks, look = 'plain') {
  const s = STYLES[look] ?? STYLES.modern;
  const run = (text, props = '') =>
    `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
  const para = (style, inside, more = '') =>
    `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/>${more}</w:pPr>` : ''}${inside}</w:p>`;
  const body = blocks
    .map(b => {
      if (b.type === 'name') return b.text ? para('Title', run(b.text)) : '';
      if (b.type === 'title') return para('Subtitle', run(b.text));
      if (b.type === 'contact') return para('Contact', run(b.items.join(' | ')));
      if (b.type === 'head') return para('Heading1', run(b.text));
      if (b.type === 'line') return para('ListBullet', run(b.text), BULLET);
      if (b.type === 'entry') {
        const same = s.sameLine && b.dates;
        const under = [b.place, !same && b.dates].filter(Boolean).join(' | ');
        return (
          para(
            'Heading2',
            run(b.title) +
              (same
                ? `<w:r><w:rPr><w:b w:val="0"/><w:color w:val="${s.soft}"/></w:rPr><w:tab/><w:t xml:space="preserve">${xml(b.dates)}</w:t></w:r>`
                : ''),
          ) + (under ? para('Place', run(under)) : '')
        );
      }
      return para('', run(b.text));
    })
    .join('');
  const name = blocks.find(b => b.type === 'name')?.text ?? '';
  const top = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const kind = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip({
    '[Content_Types].xml': `${top}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${kind}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${kind}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${kind}.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `${top}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'docProps/core.xml': `${top}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(name ? name + ' Resume' : 'Resume')}</dc:title><dc:creator>${xml(name)}</dc:creator></cp:coreProperties>`,
    'word/_rels/document.xml.rels': `${top}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${rel}/numbering" Target="numbering.xml"/></Relationships>`,
    'word/styles.xml': top + styles(s),
    'word/numbering.xml': top + NUMBERS,
    'word/document.xml': `${top}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1000" w:right="1080" w:bottom="1000" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  });
}
