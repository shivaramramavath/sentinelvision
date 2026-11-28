export abstract class BaseMapper<TDomain, TPersistence, TDto> {
  abstract toDomain(doc: TPersistence): TDomain;
  abstract toPersistence(entity: TDomain): Partial<TPersistence>;
  abstract toDto(entity: TDomain): TDto;
}
