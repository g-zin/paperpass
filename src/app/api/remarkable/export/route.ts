import { NextRequest, NextResponse } from 'next/server';
import { exportRemarkablePdf } from '@/lib/remarkable-pdf';
import { PaperDocument, Pass1Data } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      paper: PaperDocument;
      pass1: Pass1Data;
      originalPdfBase64?: string;
    };

    if (!body.paper || !body.pass1) {
      return NextResponse.json({ error: 'Missing paper or Pass 1 data.' }, { status: 400 });
    }

    const MAX_ORIGINAL_PDF_BYTES = 18 * 1024 * 1024;
    const MAX_BASE64_CHARS = Math.ceil((MAX_ORIGINAL_PDF_BYTES * 4) / 3) + 8;
    let originalBytes: Uint8Array | undefined;
    if (body.originalPdfBase64) {
      if (body.originalPdfBase64.length > MAX_BASE64_CHARS) {
        return NextResponse.json({ error: 'Original PDF exceeds 18 MB limit.' }, { status: 413 });
      }
      const buf = Buffer.from(body.originalPdfBase64, 'base64');
      if (buf.byteLength > MAX_ORIGINAL_PDF_BYTES) {
        return NextResponse.json({ error: 'Original PDF exceeds 18 MB limit.' }, { status: 413 });
      }
      originalBytes = new Uint8Array(buf);
    }

    const pdfBytes = await exportRemarkablePdf(body.paper, body.pass1, originalBytes);
    const safeSlug = String(body.paper.title || 'study-pack')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="PaperPass-${safeSlug || 'study-pack'}-reMarkable-Pro.pdf"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate reMarkable PDF.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
