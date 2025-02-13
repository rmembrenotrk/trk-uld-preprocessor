import Redis from 'redis-fast-driver';

const client = new Redis({
  host: process.env.REDIS_HOST_NAME ?? '127.0.0.1', //can be IP or hostname
	port: 6379,
  auth: process.env.REDIS_ACCESS_KEY ?? '',
  maxRetries: -1,
  db: 0, //optional db selection
	autoConnect: true,
  tryToReconnect: true,
	doNotSetClientName: false,
	doNotRunQuitOnEnd: false,
	reconnectTimeout: 1000,
});
client.on("error", (ex : Error) => {
  console.log("redis: error occured", ex);
});
client.on("reconnecting", (num: number) => {
  console.log(`redis: reconnecting lost connection attempt # ${num}`);
});
client.on("connect", () => {
  console.log("redis: connection ready");
});

export type RedisSortedSetMember = {
  score: number,
  value: string
}

export const getLatestPatches = async (zSetKey : string, ackTs : number | undefined) : Promise<any[]> => {
  // If ackTs is not provided get the whole Sorted Set (-infinity to infinity)
  // This is an exclusive bound by adding a '(' char to the request args
  const minBounds : string = (ackTs != undefined
    ? `(${ackTs}`
    : ' -inf'
  );

  return client.rawCallAsync(['zrangebyscore', zSetKey, minBounds, 'inf', 'withscores']);
}

export const removeOlderPatches = async (zSetKey : string, ackTs : number) : Promise<any>  => {
  return client.rawCallAsync(['zRemRangeByScore', zSetKey, '-inf', `${ackTs}`]);
}
