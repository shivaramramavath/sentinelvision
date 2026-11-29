import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type {
  ISearchMode,
  SearchModeInput,
  SearchModeType,
  SearchResultDto,
} from '../../domain/interfaces/search-mode.interface.js';
import { SEARCH_MODES } from '../../search.tokens.js';

@Injectable()
export class SearchService {
  private readonly modeMap: Map<SearchModeType, ISearchMode>;

  constructor(
    @Inject(SEARCH_MODES) modes: ISearchMode[],
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
  ) {
    this.modeMap = new Map(modes.map((m) => [m.mode, m]));
  }

  async search(
    mode: SearchModeType,
    input: SearchModeInput,
    actorId: string,
  ): Promise<SearchResultDto[]> {
    const handler = this.modeMap.get(mode);
    if (!handler) {
      throw new BadRequestException(`Unsupported search mode '${mode}'`);
    }

    const results = await handler.execute(input);

    // Audit metadata only; uploaded images are never logged or stored.
    await this.auditWriter.record({
      type: AuditEventType.CaseUpdated,
      actorId,
      subjectType: 'watchlist_search',
      subjectId: input.caseId ?? mode,
      payload: {
        action: 'watchlist.search',
        mode,
        imageCount: input.images?.length ?? 0,
        resultCount: results.length,
      },
    });

    return results;
  }
}
