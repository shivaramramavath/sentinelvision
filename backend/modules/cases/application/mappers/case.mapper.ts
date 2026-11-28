import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { CaseEntity } from '../../domain/entities/case.entity.js';
import type { CaseDocument } from '../../infrastructure/schemas/case.schema.js';
import type { CaseDto } from '../dto/case.dto.js';

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

@Injectable()
export class CaseMapper extends BaseMapper<CaseEntity, CaseDocument, CaseDto> {
  toDto(entity: CaseEntity, includeReporter = false): CaseDto {
    return {
      id: entity.id,
      caseNumber: entity.caseNumber,
      personName: entity.personName,
      ...(entity.age !== undefined ? { age: entity.age } : {}),
      ...(entity.gender !== undefined ? { gender: entity.gender } : {}),
      ...(entity.heightCm !== undefined ? { heightCm: entity.heightCm } : {}),
      ...(entity.clothing !== undefined ? { clothing: entity.clothing } : {}),
      ...(entity.bag !== undefined ? { bag: entity.bag } : {}),
      ...(entity.distinguishingMarks !== undefined
        ? { distinguishingMarks: entity.distinguishingMarks }
        : {}),
      ...(entity.lastSeen
        ? {
            lastSeen: {
              placeText: entity.lastSeen.placeText,
              lat: entity.lastSeen.lat,
              lng: entity.lastSeen.lng,
              time: toIso(entity.lastSeen.time),
            },
          }
        : {}),
      ...(includeReporter && entity.reporter
        ? { reporter: entity.reporter }
        : {}),
      status: entity.status,
      priority: entity.priority,
      createdBy: entity.createdBy,
      ...(entity.activatedAt ? { activatedAt: toIso(entity.activatedAt) } : {}),
      ...(entity.closedBy !== undefined ? { closedBy: entity.closedBy } : {}),
      ...(entity.closedAt ? { closedAt: toIso(entity.closedAt) } : {}),
      ...(entity.closeReason !== undefined
        ? { closeReason: entity.closeReason }
        : {}),
      autoVerify: entity.autoVerify,
      allowTraining: entity.allowTraining,
      legalHold: entity.legalHold,
      createdAt: toIso(entity.createdAt),
      updatedAt: toIso(entity.updatedAt),
    };
  }

  toDomain(doc: CaseDocument): CaseEntity {
    const coords = doc.lastSeen?.location?.coordinates;
    return CaseEntity.create({
      id: String(doc._id),
      caseNumber: doc.caseNumber,
      personName: doc.personName,
      age: doc.age,
      gender: doc.gender,
      heightCm: doc.heightCm,
      clothing: doc.clothing,
      bag: doc.bag,
      distinguishingMarks: doc.distinguishingMarks,
      lastSeen:
        doc.lastSeen && coords
          ? {
              placeText: doc.lastSeen.placeText,
              lng: coords[0] ?? 0,
              lat: coords[1] ?? 0,
              time: doc.lastSeen.time,
            }
          : undefined,
      reporter: doc.reporter,
      status: doc.status,
      priority: doc.priority,
      createdBy: doc.createdBy,
      activatedAt: doc.activatedAt,
      closedBy: doc.closedBy,
      closedAt: doc.closedAt,
      closeReason: doc.closeReason,
      autoVerify: doc.autoVerify ?? true,
      allowTraining: doc.allowTraining ?? false,
      legalHold: doc.legalHold ?? false,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(entity: Partial<CaseEntity>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (entity.caseNumber !== undefined) out.caseNumber = entity.caseNumber;
    if (entity.personName !== undefined) out.personName = entity.personName;
    if (entity.age !== undefined) out.age = entity.age;
    if (entity.gender !== undefined) out.gender = entity.gender;
    if (entity.heightCm !== undefined) out.heightCm = entity.heightCm;
    if (entity.clothing !== undefined) out.clothing = entity.clothing;
    if (entity.bag !== undefined) out.bag = entity.bag;
    if (entity.distinguishingMarks !== undefined)
      out.distinguishingMarks = entity.distinguishingMarks;
    if (entity.lastSeen !== undefined) {
      out.lastSeen = {
        placeText: entity.lastSeen.placeText,
        location: {
          type: 'Point',
          coordinates: [entity.lastSeen.lng, entity.lastSeen.lat],
        },
        time: entity.lastSeen.time,
      };
    }
    if (entity.reporter !== undefined) out.reporter = entity.reporter;
    if (entity.status !== undefined) out.status = entity.status;
    if (entity.priority !== undefined) out.priority = entity.priority;
    if (entity.createdBy !== undefined) out.createdBy = entity.createdBy;
    if (entity.activatedAt !== undefined) out.activatedAt = entity.activatedAt;
    if (entity.closedBy !== undefined) out.closedBy = entity.closedBy;
    if (entity.closedAt !== undefined) out.closedAt = entity.closedAt;
    if (entity.closeReason !== undefined) out.closeReason = entity.closeReason;
    if (entity.autoVerify !== undefined) out.autoVerify = entity.autoVerify;
    if (entity.allowTraining !== undefined)
      out.allowTraining = entity.allowTraining;
    if (entity.legalHold !== undefined) out.legalHold = entity.legalHold;
    if (entity.deletedAt !== undefined) out.deletedAt = entity.deletedAt;
    return out;
  }
}
