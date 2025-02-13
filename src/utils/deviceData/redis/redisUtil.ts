import Redis from 'redis-fast-driver';

const client = new Redis({
  host: '127.0.0.1', //can be IP or hostname
	port: 6379,
  maxRetries: -1,
  auth: '',
  db: 0, //optional db selection
	autoConnect: true,
  tryToReconnect: true,
	doNotSetClientName: false,
	doNotRunQuitOnEnd: false,
	reconnectTimeout: 1000,
  // process.env.REDIS_PORT,
  // process.env.REDIS_HOST_NAME,
  // {
  //   auth_pass: process.env.REDIS_ACCESS_KEY,
  //   tls: { servername: process.env.REDIS_HOST_NAME },
  // }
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

  return client.rawCallAsync(['zRange', zSetKey, minBounds, 'inf', 'BYSCORE']);
}

export const removeOlderPatches = async (zSetKey : string, ackTs : number) : Promise<any>  => {
  return client.rawCallAsync(['zRemRangeByScore', zSetKey, '-inf', `${ackTs}`]);
}
