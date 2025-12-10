import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LoggerModule } from 'nestjs-pino';
import { DatadogTraceModule } from 'nestjs-ddtrace';
import { IngressModule } from './ingress/ingress.module';

@Module({
  imports: [
    LoggerModule.forRoot(),
    DatadogTraceModule.forRoot(),
    IngressModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
