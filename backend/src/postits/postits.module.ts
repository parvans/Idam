import { Module } from '@nestjs/common';
import { PostItsController } from './postits.controller';

@Module({
  controllers: [PostItsController],
})
export class PostItsModule {}
