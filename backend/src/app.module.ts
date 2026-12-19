import { Controller, Get, Inject, Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { InvitesModule } from './invites/invites.module';
import { MediaModule } from './media/media.module';
import { PostItsModule } from './postits/postits.module';
import { RealtimeModule } from './realtime/realtime.module';
import { RoomsModule } from './rooms/rooms.module';
import { DataStoreService } from './storage/data-store.service';
import { StorageModule } from './storage/storage.module';
import { WorkspacesModule } from './workspaces/workspaces.module';
import { YjsModule } from './yjs/yjs.module';

@Controller('api/health')
class HealthController {
  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  @Get()
  check() {
    return {
      ok: true,
      service: 'idam-api',
      storageMode: this.store.getStorageMode(),
    };
  }
}

@Module({
  imports: [
    StorageModule,
    AuthModule,
    WorkspacesModule,
    RoomsModule,
    PostItsModule,
    InvitesModule,
    MediaModule,
    RealtimeModule,
    YjsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
