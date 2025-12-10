import { Injectable, Logger } from '@nestjs/common';
import { Span } from 'nestjs-ddtrace';
import {
  EventHubBufferedProducerClient,
  EventHubBufferedProducerClientOptions,
} from '@azure/event-hubs';
import { UldMeshPacket } from '../../packets/mesh';
import { UldProxPacket } from '../../packets/prox';
import * as dotenv from 'dotenv';

dotenv.config();

@Injectable()
@Span()
export class EventHubProducerService {
  private readonly logger = new Logger(EventHubProducerService.name);
  private evBufferedProducerClient: EventHubBufferedProducerClient;

  constructor() {
    const trkEventHubConnectionString: string | undefined =
      process.env.EVENT_HUB_PRODUCER_CONNECTION_STRING;
    const trkEventHubName: string | undefined =
      process.env.EVENT_HUB_PRODUCER_NAME;

    if (!trkEventHubConnectionString) {
      this.logger.error('Event Hub connection string is not provided.');
      throw new Error(`Invalid Event Hub Connection String.`);
    }
    if (!trkEventHubName) {
      this.logger.error('Event Hub name is not provided.');
      throw new Error(`Invalid Event Hub Name prop.`);
    }

    const options: EventHubBufferedProducerClientOptions = {
      maxEventBufferLengthPerPartition:
        parseInt(process.env.MAX_EVENT_BUFFER_LENGTH_PER_PARTITION || '') ||
        1500,
      onSendEventsErrorHandler: (errorInfo) => {
        this.logger.error({ msg: 'Failed to send events:', err: errorInfo.error });
        this.logger.error({ msg: 'Events that failed to send:', events: errorInfo.events });
      },
      onSendEventsSuccessHandler: (successInfo) => {
        this.logger.log('Successfully sent events:', successInfo.events);
      },
      maxWaitTimeInMs:
        parseInt(process.env.BUFFERED_PRODUCER_CLIENT_MAX_WAIT_TIME_MS || '') ||
        50,
      retryOptions: {
        maxRetries: 2,
        retryDelayInMs: 250,
      },
    };

    this.evBufferedProducerClient = new EventHubBufferedProducerClient(
      trkEventHubConnectionString,
      trkEventHubName,
      options,
    );
  }

  public async sendToEventHub(proxPackets: Array<UldMeshPacket | UldProxPacket>) {
    try {
      this.logger.debug('pushingToEventHub');

      for (const proxPacket of proxPackets) {
        const { id } = proxPacket;
        await this.evBufferedProducerClient.enqueueEvents([{ body: proxPacket }], { partitionKey: id });
        this.logger.debug(`Event for ${id} has been added to the buffer with partition key ${id}.`);
      }

      this.logger.debug('pushedToEventHub');
    } catch (err) {
      this.logger.error({
        msg: `logName=eventHubEnqueueError`,
        err,
      });
      throw err;
    }
  }
}
