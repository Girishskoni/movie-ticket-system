import { Module, forwardRef } from '@nestjs/common';
import { ShowtimesController } from './showtimes.controller';
import { ShowtimesService } from './showtimes.service';
import { TheatersModule } from '../theaters/theaters.module';
import { MoviesModule } from '../movies/movies.module';

@Module({
  imports: [TheatersModule, MoviesModule],
  controllers: [ShowtimesController],
  providers: [ShowtimesService],
  exports: [ShowtimesService],
})
export class ShowtimesModule {}
