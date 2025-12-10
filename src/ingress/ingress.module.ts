import { Module } from '@nestjs/common';
import { IngressService } from './ingress.service';
import { IngressController } from './ingress.controller';
import { EventHubProducerService } from '../services/eventhubs/EventHubProducerService';
import { PacketSanitizer } from 'src/utils/PacketSanity';

@Module({
  controllers: [IngressController],
  providers: [IngressService, EventHubProducerService, PacketSanitizer],
})
export class IngressModule {}
