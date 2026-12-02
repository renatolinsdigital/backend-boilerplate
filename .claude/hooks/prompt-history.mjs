#!/usr/bin/env node
// UserPromptSubmit hook. Keeps every prompt the user sends, with its date, in two git-ignored
// files at the project root (.claude/rules/prompt-history.md):
//
//   .claude/prompt-history.jsonl   the record (one JSON object per prompt, append only)
//   prompt_history.docx            the same, readable in Word; rebuilt from the record
//
// The .docx is rebuilt each time, so a copy that Word held open (and so could not be written)
// catches up on the next prompt. The hook never blocks a prompt: every failure exits 0.
//
//   node .claude/hooks/prompt-history.mjs --dump [--last 10]   print the history as text
//   node .claude/hooks/prompt-history.mjs --rebuild            rebuild the .docx from the record

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const RECORD_FILE = path.join('.claude', 'prompt-history.jsonl');
const DOCUMENT_FILE = 'prompt_history.docx';

const projectRoot = () => process.env.CLAUDE_PROJECT_DIR || process.cwd();

function readEntries(root) {
  try {
    return fs
      .readFileSync(path.join(root, RECORD_FILE), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function appendEntry(root, entry) {
  const file = path.join(root, RECORD_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(entry)}\n`);
}

const escapeXml = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // characters XML 1.0 cannot carry
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

const run = (text, properties = '') =>
  `<w:r>${properties ? `<w:rPr>${properties}</w:rPr>` : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;

function paragraph(runs) {
  return `<w:p>${runs}</w:p>`;
}

function bodyParagraph(text) {
  const lines = text.split(/\r?\n/);
  return paragraph(lines.map((line) => run(line)).join('<w:r><w:br/></w:r>'));
}

function documentXml(entries) {
  const parts = [paragraph(run('Prompt history', '<w:b/><w:sz w:val="36"/>'))];

  for (const entry of entries) {
    const when = new Date(entry.at).toISOString().replace('T', ' ').slice(0, 16);
    parts.push(
      paragraph(
        run(
          `${when} UTC  (session ${String(entry.session).slice(0, 8)})`,
          '<w:b/><w:sz w:val="26"/>',
        ),
      ),
    );
    parts.push(bodyParagraph(entry.prompt));
  }

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    parts.join('') +
    '</w:body></w:document>'
  );
}

// ---- the smallest ZIP that Word opens: stored (uncompressed) entries --------------------

function zip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of files) {
    const nameBytes = Buffer.from(name, 'utf8');
    const data = Buffer.from(content, 'utf8');
    const checksum = zlib.crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    localParts.push(local, nameBytes, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBytes);

    offset += local.length + nameBytes.length + data.length;
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, ...centralParts, end]);
}

export function buildDocx(entries) {
  return zip([
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>',
    },
    { name: 'word/document.xml', content: documentXml(entries) },
  ]);
}

function writeDocument(root, entries) {
  const target = path.join(root, DOCUMENT_FILE);
  const temporary = `${target}.tmp`;
  fs.writeFileSync(temporary, buildDocx(entries));
  fs.renameSync(temporary, target);
}

function dump(root, last) {
  const entries = readEntries(root);
  const shown = last ? entries.slice(-last) : entries;

  for (const entry of shown) {
    process.stdout.write(
      `## ${entry.at} (session ${String(entry.session).slice(0, 8)})\n${entry.prompt}\n\n`,
    );
  }
}

function handlePrompt(root) {
  let payload;
  try {
    payload = JSON.parse(fs.readFileSync(0, 'utf8'));
  } catch {
    return;
  }

  const prompt = typeof payload?.prompt === 'string' ? payload.prompt : '';
  if (!prompt.trim()) return;

  appendEntry(root, {
    at: new Date().toISOString(),
    session: payload.session_id ?? 'unknown',
    prompt,
  });
  writeDocument(root, readEntries(root));
}

function main() {
  const root = projectRoot();
  const [mode, ...rest] = process.argv.slice(2);

  if (mode === '--dump') {
    const lastIndex = rest.indexOf('--last');
    dump(root, lastIndex >= 0 ? Number(rest[lastIndex + 1]) || 0 : 0);
  } else if (mode === '--rebuild') {
    writeDocument(root, readEntries(root));
  } else {
    handlePrompt(root);
  }
}

try {
  main();
} catch (error) {
  // History is a convenience: never get in the way of the prompt
  process.stderr.write(
    `prompt-history: ${error instanceof Error ? error.message : String(error)}\n`,
  );
}
