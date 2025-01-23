import { createClient, RedisClientType } from 'redis';

export type RedisSortedSetMember = {
  score: number,
  value: string
}

export class RedisDriver {
  #client : RedisClientType;
  #initialized : boolean;

  constructor() {
    this.#client = createClient(
      // {
      //   username: 'default',
      //   password: process.env.REDIS_ACCESS_KEY,
      //   socket: {
      //       host: process.env.REDIS_HOST_NAME,
      //       port: process.env.REDIS_PORT,
      //       tls: process.env.REDIS_TLS === 'true'
      //   }
      // }
    );
    this.#client.on('error', (err: Error) => console.log('Redis Client Error', err));
    this.#initialized = false;
  }

  async #initialize() {
    if (!this.#initialized) {
      await this.#client.connect();
      this.#initialized = true;
    }
  }

  async getLatestPatches(zSetKey : string, ackTs : number | undefined) : Promise<Array<RedisSortedSetMember>> {
    await this.#initialize();
    // If ackTs is not provided get the whole Sorted Set (-infinity to infinity)
    const minBounds : string = (ackTs != undefined
      ? `(${ackTs}`
      : ' -inf'
    );

    return this.#client.zRangeWithScores(zSetKey, minBounds, 'inf', { BY: 'SCORE' });
  }

  async removeOlderPatches(zSetKey : string, ackTs : number) : Promise<number> {
    await this.#initialize();

    return this.#client.zRemRangeByScore(zSetKey, '-inf', ackTs);
  }
}
