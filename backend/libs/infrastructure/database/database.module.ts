import { Logger, Module, type OnModuleDestroy } from '@nestjs/common';
import { InjectConnection, MongooseModule } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import { createDatabaseConfig } from '../../configuration/database.config.js';
import type { AppConfig } from '../../configuration/env.schema.js';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => {
        const dbConfig = createDatabaseConfig(config);
        const logger = new Logger('DatabaseModule');
        return {
          uri: dbConfig.uri,
          autoIndex: dbConfig.autoIndex,
          connectionFactory: (connection: Connection) => {
            connection.on('connected', () => logger.log('MongoDB connected'));
            connection.on('disconnected', () =>
              logger.warn('MongoDB disconnected'),
            );
            connection.on('error', (err: Error) =>
              logger.error(`MongoDB connection error: ${err.message}`),
            );
            return connection;
          },
        };
      },
    }),
  ],
  exports: [MongooseModule],
})
export class DatabaseModule implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseModule.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async onModuleDestroy(): Promise<void> {
    if (this.connection.readyState !== 0) {
      await this.connection.close();
      this.logger.log('MongoDB connection closed gracefully');
    }
  }
}
