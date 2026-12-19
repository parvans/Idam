import { Module } from '@nestjs/common';
import { LiveKitService } from './livekit.service';
import { MediaController } from './media.controller';

@Module({
  controllers: [MediaController],
  providers: [LiveKitService],
  exports: [LiveKitService],
})
export class MediaModule {}
