import { NextRequest, NextResponse } from 'next/server';
import { importAnnotatedPdf } from '@/lib/remarkable-pdf';

const MAX_BYTES = 18 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please upload an annotated PDF.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Annotated PDF exceeds 18 MB limit.' }, { status: 413 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await importAnnotatedPdf(bytes);

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse annotated PDF.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
