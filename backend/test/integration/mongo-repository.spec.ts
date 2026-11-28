import mongoose, { Schema, type Connection, type Model } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { BaseMapper } from '../../libs/core/application/contracts/base.mapper.js';
import {
  BaseEntity,
  type BaseEntityProps,
} from '../../libs/core/domain/entities/base.entity.js';
import {
  BaseRepository,
  type BaseDocument,
} from '../../libs/infrastructure/database/base/base.repository.js';
import { createTestNamespace } from '../support/namespace.js';

interface HealthCheckDoc extends BaseDocument {
  label: string;
}

class HealthCheckEntity extends BaseEntity {
  readonly label: string;

  constructor(props: BaseEntityProps & { label: string }) {
    super(props);
    this.label = props.label;
  }
}

class HealthCheckMapper extends BaseMapper<
  HealthCheckEntity,
  HealthCheckDoc,
  { id: string; label: string }
> {
  toDomain(doc: HealthCheckDoc): HealthCheckEntity {
    return new HealthCheckEntity({
      id: String(doc._id),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      deletedAt: doc.deletedAt ?? null,
      label: doc.label,
    });
  }

  toPersistence(entity: HealthCheckEntity): Partial<HealthCheckDoc> {
    return { label: entity.label };
  }

  toDto(entity: HealthCheckEntity): { id: string; label: string } {
    return { id: entity.id, label: entity.label };
  }
}

class HealthCheckRepository extends BaseRepository<
  HealthCheckEntity,
  HealthCheckDoc
> {
  constructor(model: Model<HealthCheckDoc>) {
    super(model, new HealthCheckMapper());
  }
}

describe('BaseRepository (real MongoDB Atlas)', () => {
  const ns = createTestNamespace();
  let conn: Connection;
  let repo: HealthCheckRepository;

  beforeAll(async () => {
    const cfg = loadEnv();
    const url = new URL(cfg.MONGODB_URI);
    url.pathname = `/${ns.mongoDb}`;
    conn = await mongoose
      .createConnection(url.toString(), { autoIndex: false })
      .asPromise();
    const schema = new Schema<HealthCheckDoc>(
      {
        label: { type: String, required: true },
        deletedAt: { type: Date, default: null },
      },
      { timestamps: true, collection: 'healthchecks' },
    );
    const model = conn.model<HealthCheckDoc>('HealthCheck', schema);
    repo = new HealthCheckRepository(model);
  }, 30000);

  afterAll(async () => {
    if (conn) {
      await conn.dropDatabase();
      await conn.close();
    }
  }, 30000);

  it('creates, reads, updates, and soft-deletes a document', async () => {
    const created = await repo.create({ label: 'atlas-ping' });
    expect(created.id).toBeTruthy();
    expect(created.label).toBe('atlas-ping');
    expect(created.deletedAt).toBeNull();

    const found = await repo.findById(created.id);
    expect(found?.label).toBe('atlas-ping');

    const updated = await repo.update(created.id, { label: 'atlas-pong' });
    expect(updated?.label).toBe('atlas-pong');

    const deleted = await repo.softDelete(created.id);
    expect(deleted).toBe(true);

    const afterDelete = await repo.findById(created.id);
    expect(afterDelete).toBeNull();
  }, 20000);
});
