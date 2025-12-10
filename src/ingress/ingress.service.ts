import { BadRequestException, HttpException, Injectable, Logger } from '@nestjs/common';
import { Span } from 'nestjs-ddtrace';
import { Success } from '../classes/success';
import { UldMeshPacket } from '../packets/mesh';
import { UldProxPacket } from '../packets/prox';
import { productTypes, eventTypes } from '../utils/constants';
import { isValidValue } from '../utils/utils';
import { EventHubProducerService } from '../services/eventhubs/EventHubProducerService';
import { PacketSanitizer } from '../utils/PacketSanity';

@Injectable()
@Span()
export class IngressService {
  private static meshCodes:Set<string> = new Set(['5258', '0202', '4954']);
  private readonly logger = new Logger(IngressService.name);

  constructor(
    private eventHubProducerService: EventHubProducerService,
    private packetSanitizer: PacketSanitizer,
  ) {}

  private isInFuture(
    ts: number,
    currentTs: number = Math.floor(Date.now()/1000),
  ) {
    return ts > currentTs;
  };

  public async processEvent(bodyObject: any): Promise<Success> {
    try {
      let packet: UldProxPacket | UldMeshPacket;
      const eventType: eventTypes | null = this.classifyEvent(bodyObject);
      const preprocessorTs = Math.floor(Date.now()/1000);

      switch (eventType) {
        case eventTypes.DIRECT:
        case eventTypes.INDIRECT:
          packet = this.packetSanitizer.sanitizeProxPacket(bodyObject);
          // if (process.env.MASK_TS) {
            packet.trueTs = packet.ts;
            packet.ts = preprocessorTs; // NEEDS TO BE REMOVED AS SOON AS FW IS FIXED
          // }
          break;
        case eventTypes.MESH:
          packet = this.packetSanitizer.sanitizeMeshPacket(bodyObject);
          if (this.isInFuture(packet.ts, preprocessorTs)) {
            packet.ts = preprocessorTs;
          }
          break;
        default:
          this.logger.error({
            msg: 'processEvent: Failed to classify packet',
            eventType,
          });
          throw new BadRequestException();
      }

      packet.eventType = eventType;
      const events: Array<UldMeshPacket | UldProxPacket> = [packet];
      this.logger.log({
        msg: 'EVENTS',
        events,
      });

      await this.eventHubProducerService.sendToEventHub(events);
      return new Success('OK', 200); 
    } catch (err) {
      this.logger.error({
        msg: 'processEvent: Failed to process packet.',
        err,
      });
      if (err instanceof HttpException) {
        throw err;
      }
      throw new BadRequestException();
    }
  }

  private classifyEvent(event: any): eventTypes | null {
    const { G1, pt } = event;
    if (Object.hasOwn(event, 'G1') &&
      isValidValue(G1) &&
      (IngressService.meshCodes.has(G1.substring(0, 4)))
    ) {
      return eventTypes.MESH;
    }

    if (Object.hasOwn(event, 'pt') && isValidValue(pt)) {
      switch (pt) {
        case productTypes.TUG:
        case productTypes.TRAILER:
          return eventTypes.INDIRECT;
        case productTypes.ULD:
          return eventTypes.DIRECT
      }
    }

    this.logger.debug({
      msg: 'classifyEvent: Cannot classify event.',
      event,
    });

    return null;
  }
}
