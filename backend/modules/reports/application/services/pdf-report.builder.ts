import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Types, type Connection } from 'mongoose';
import type { IReportBuilder } from '../../domain/interfaces/report-repository.interface.js';

@Injectable()
export class PdfReportBuilder implements IReportBuilder {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async build(caseId: string): Promise<Buffer> {
    const db = this.connection.db;
    const caseFilter = Types.ObjectId.isValid(caseId)
      ? { _id: new Types.ObjectId(caseId), deletedAt: null }
      : { caseNumber: caseId, deletedAt: null };

    const caseDoc = db
      ? await db.collection('cases').findOne(caseFilter)
      : null;
    const sightings = db
      ? await db
          .collection('sightings')
          .find({ caseId, deletedAt: null })
          .sort({ firstSeenAt: 1 })
          .limit(50)
          .toArray()
      : [];
    const evidence = db
      ? await db
          .collection('evidence')
          .find({ caseId, deletedAt: null })
          .limit(50)
          .toArray()
      : [];
    const reviews = db
      ? await db
          .collection('reviews')
          .find({ caseId })
          .sort({ createdAt: -1 })
          .limit(50)
          .toArray()
      : [];
    const audit = db
      ? await db
          .collection('audit_ledger')
          .find({ subjectId: caseId })
          .sort({ seq: -1 })
          .limit(20)
          .toArray()
      : [];

    const lines = [
      `SentinelVision Case Report`,
      `Case ID: ${caseId}`,
      `Case Number: ${String(caseDoc?.caseNumber ?? caseId)}`,
      `Person: ${String(caseDoc?.personName ?? 'Unknown')}`,
      `Sightings: ${sightings.length}`,
      `Reviews: ${reviews.length}`,
      `Evidence Hashes: ${evidence.map((e) => String(e.sha256 ?? '')).join(', ') || 'None'}`,
      `Audit Entries: ${audit.length}`,
      `Generated At: ${new Date().toISOString()}`,
    ];

    const text = lines.join('\n');
    const escaped = text.replace(/[()\\]/g, '\\$&').replace(/\n/g, ') Tj T* (');
    const stream = `BT /F1 11 Tf 40 760 Td 14 TL (${escaped}) Tj ET`;
    const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${stream.length} >> stream
${stream}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000000 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
0
%%EOF`;

    return Buffer.from(pdf, 'utf8');
  }
}
