import { NextRequest, NextResponse } from 'next/server';
import { lookup } from 'node:dns/promises';
import { extractText, getDocumentProxy, getMeta } from 'unpdf';
import { extractPaperMetadataFromPdfText, PdfMetaInfo } from '@/lib/pdf-metadata';

const MAX_PDF_BYTES = 18 * 1024 * 1024; // 18 MB

function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    ip === '::1' ||
    ip === '::' ||
    ip === '0.0.0.0' ||
    ip.startsWith('127.') ||
    ip.startsWith('0.') ||
    ip.startsWith('10.') ||
    ip.startsWith('169.254.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip) || // CGNAT 100.64.0.0/10
    /^(22[4-9]|23\d|24\d|25[0-5])\./.test(ip) || // Multicast & reserved
    /^f[cd][0-9a-f]{2}:/.test(ip) || // IPv6 ULA fc00::/7
    /^fe[89ab][0-9a-f]:/.test(ip) || // IPv6 link-local fe80::/10
    ip.startsWith('::ffff:') || // IPv4-mapped IPv6
    /^::[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(ip) // IPv4-compatible IPv6
  ) {
    return true;
  }
  return false;
}

/**
 * Validates external paper URLs and prevents SSRF against localhost / private / link-local ranges.
 */
export function normalizeAndValidatePaperUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http(s) paper URLs are supported.');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const blockedHosts = ['localhost', 'metadata.google.internal'];
  if (
    blockedHosts.includes(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isBlockedIpAddress(host)
  ) {
    throw new Error('Private or local network URLs are not allowed.');
  }

  // Auto-convert arXiv abstract links to PDF links
  if (host === 'arxiv.org' && parsed.pathname.startsWith('/abs/')) {
    const id = parsed.pathname.replace('/abs/', '').replace(/\.pdf$/, '').trim();
    if (!id) {
      throw new Error('Invalid arXiv URL: missing paper identifier.');
    }
    return `https://arxiv.org/pdf/${id}.pdf`;
  }

  return parsed.toString();
}

async function assertPublicDns(urlString: string): Promise<void> {
  const host = new URL(urlString).hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const records = await lookup(host, { all: true });
  if (records.length === 0) {
    throw new Error('Could not resolve paper host.');
  }
  for (const record of records) {
    if (isBlockedIpAddress(record.address)) {
      throw new Error('Private or local network URLs are not allowed.');
    }
  }
}

async function fetchWithValidatedRedirects(initialUrl: string, maxRedirects = 3): Promise<Response> {
  let currentUrl = normalizeAndValidatePaperUrl(initialUrl);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertPublicDns(currentUrl);
    const res = await fetch(currentUrl, {
      headers: { 'User-Agent': 'PaperPass/1.0 (Keshav-Ganjali AI Reader)' },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw new Error(`Redirect response (${res.status}) missing Location header.`);
      }
      if (hop === maxRedirects) {
        throw new Error('Too many redirects while fetching paper URL.');
      }
      currentUrl = normalizeAndValidatePaperUrl(new URL(location, currentUrl).toString());
      continue;
    }

    return res;
  }

  throw new Error('Failed to resolve paper URL.');
}

async function readResponseWithLimit(res: Response, maxBytes: number): Promise<Uint8Array> {
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new Error('Remote file exceeds 18 MB limit.');
    }
    return buf;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Remote file exceeds 18 MB limit.');
      }
      chunks.push(value);
    }
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

function splitIntoSections(rawText: string) {
  const lines = rawText.split(/\r?\n/);
  const sections: Array<{ id: string; label: string; title: string; excerpt: string }> = [];
  const headingRegex =
    /^(?:((?:[IVX]{1,4}\.|[A-Z]\.|\d+(?:\.\d+){0,2}))\s+([A-Za-z][A-Za-z0-9\s\-:,()]{2,72})|(Abstract|Introduction|Background|Related Work|Study Design|Methodology|Method|Approach|Evaluation|Results|Study Results|Discussion|Threats to Validity|Limitations|Conclusion|Conclusions))$/i;

  const headingIndices: Array<{ lineIdx: number; label: string; title: string }> = [];

  for (let i = 0; i < lines.length && headingIndices.length < 20; i++) {
    const line = lines[i].trim();
    if (!line || line.length > 90) continue;
    const match = line.match(headingRegex);
    if (match) {
      if (match[3]) {
        const title = match[3].trim();
        headingIndices.push({ lineIdx: i, label: title, title });
      } else if (match[1] && match[2]) {
        const rawNum = match[1].replace(/\.$/, '');
        const title = match[2].trim();
        headingIndices.push({ lineIdx: i, label: `Sec. ${rawNum}`, title });
      }
    }
  }

  for (let h = 0; h < headingIndices.length; h++) {
    const start = headingIndices[h].lineIdx + 1;
    const end =
      h + 1 < headingIndices.length ? headingIndices[h + 1].lineIdx : Math.min(lines.length, start + 60);
    const body = lines
      .slice(start, end)
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ')
      .slice(0, 1600);

    sections.push({
      id: `sec-${h + 1}-${headingIndices[h].label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      label: headingIndices[h].label,
      title: headingIndices[h].title,
      excerpt: body || 'Read this section in the paper before unlocking the question.',
    });
  }

  if (sections.length === 0) {
    const chunkSize = Math.max(800, Math.ceil(rawText.length / 6));
    const labels = [
      ['Sec. 1', 'Abstract & Introduction'],
      ['Sec. 2', 'Background & Setup'],
      ['Sec. 3', 'Method & Design'],
      ['Sec. 4', 'Results & Analysis'],
      ['Sec. 5', 'Discussion & Threats'],
      ['Sec. 6', 'Conclusion'],
    ];
    for (let i = 0; i < labels.length; i++) {
      const slice = rawText.slice(i * chunkSize, (i + 1) * chunkSize).trim();
      if (!slice) break;
      sections.push({
        id: `sec-${i + 1}`,
        label: labels[i][0],
        title: labels[i][1],
        excerpt: slice.slice(0, 1600),
      });
    }
  }

  return sections;
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Please upload a PDF file.' }, { status: 400 });
      }
      if (file.size > MAX_PDF_BYTES) {
        return NextResponse.json({ error: 'PDF exceeds 18 MB limit.' }, { status: 413 });
      }

      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      const isLibraryMode = formData.get('mode') === 'library';

      // Parse the PDF once via a shared proxy (using a copy in normal mode so `bytes`
      // stays intact for base64 encoding if PDF.js transfers/detaches its ArrayBuffer).
      const pdf = await getDocumentProxy(isLibraryMode ? bytes : bytes.slice());
      let cleanText = '';
      let metaInfo: PdfMetaInfo | undefined;
      try {
        if (isLibraryMode) {
          const [textResult, metaResult] = await Promise.all([
            extractText(pdf, { mergePages: true }),
            getMeta(pdf).catch(() => ({ info: undefined })),
          ]);
          cleanText = (textResult.text || '').trim();
          metaInfo = metaResult?.info;
        } else {
          const textResult = await extractText(pdf, { mergePages: true });
          cleanText = (textResult.text || '').trim();
        }
      } finally {
        await pdf.loadingTask?.destroy().catch(() => {});
      }

      if (!cleanText) {
        return NextResponse.json(
          { error: 'Could not extract text from this PDF (it may be scanned/image-only).' },
          { status: 422 }
        );
      }

      // Lightweight metadata-only mode for multi-PDF / folder Personal Library import
      if (isLibraryMode) {
        const extracted = extractPaperMetadataFromPdfText(cleanText, file.name, metaInfo);
        return NextResponse.json(extracted);
      }

      const titleGuess = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
      return NextResponse.json({
        title: titleGuess,
        rawText: cleanText,
        sections: splitIntoSections(cleanText),
        pdfBase64: Buffer.from(bytes).toString('base64'),
      });
    }

    const body = (await req.json()) as { url?: string; rawText?: string; title?: string };

    if (body.url) {
      const normalizedUrl = normalizeAndValidatePaperUrl(body.url);
      const res = await fetchWithValidatedRedirects(normalizedUrl);
      if (!res.ok) {
        return NextResponse.json(
          { error: `Failed to fetch paper URL (${res.status}).` },
          { status: 502 }
        );
      }

      const contentLen = Number(res.headers.get('content-length') || '0');
      if (contentLen > MAX_PDF_BYTES) {
        return NextResponse.json({ error: 'Remote PDF exceeds 18 MB limit.' }, { status: 413 });
      }

      const buffer = await readResponseWithLimit(res, MAX_PDF_BYTES);
      const resType = res.headers.get('content-type') || '';

      if (resType.includes('pdf') || normalizedUrl.toLowerCase().endsWith('.pdf')) {
        const { text } = await extractText(buffer, { mergePages: true });
        const cleanText = (text || '').trim();
        if (!cleanText) {
          return NextResponse.json(
            { error: 'Could not extract text from this remote PDF (it may be scanned/image-only).' },
            { status: 422 }
          );
        }
        return NextResponse.json({
          title: body.title || normalizedUrl.split('/').pop()?.replace(/\.pdf$/i, '') || 'Uploaded Paper',
          sourceUrl: normalizedUrl,
          rawText: cleanText,
          sections: splitIntoSections(cleanText),
          pdfBase64: Buffer.from(buffer).toString('base64'),
        });
      }

      const htmlText = new TextDecoder().decode(buffer).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!htmlText) {
        return NextResponse.json({ error: 'No readable text found at that URL.' }, { status: 422 });
      }
      return NextResponse.json({
        title: body.title || 'Web Paper',
        sourceUrl: normalizedUrl,
        rawText: htmlText.slice(0, 60000),
        sections: splitIntoSections(htmlText),
      });
    }

    if (body.rawText?.trim()) {
      const cleanText = body.rawText.trim();
      return NextResponse.json({
        title: body.title?.trim() || 'Pasted Research Paper',
        rawText: cleanText,
        sections: splitIntoSections(cleanText),
      });
    }

    return NextResponse.json({ error: 'Provide a PDF file, URL, or paper text.' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to ingest paper.';
    const status = message.includes('exceeds 18 MB') ? 413 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
