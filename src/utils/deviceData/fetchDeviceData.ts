import { RedisDriver, RedisSortedSetMember } from './redis/RedisDriver';

const redisDriver = new RedisDriver();

function constructDiffResponse(patches: Array<RedisSortedSetMember>) {
  const lastIndex = patches.length - 1;
  const maxTs = patches[lastIndex].score;
  let diff = {};

  for (let i = lastIndex; i >= 0; i--) {
      const patchObj = JSON.parse(patches[i].value);
      // We are going present to past, so apply the patch first and then override with what is in the diff.
      diff = { ...patchObj, ...diff };
  }

  return {
      ackTs: maxTs,
      settings: diff
  };
}

export const getSettingsResponse = async (deviceId: string, ackTs: number | undefined) => {
  const zSetKey = `device_zsettings:${deviceId}`;
  const latestPatches : Array<RedisSortedSetMember> = await redisDriver.getLatestPatches(zSetKey, ackTs);
  let response;

  if (latestPatches && latestPatches.length > 0) {
    response = constructDiffResponse(latestPatches);
  }

  if (ackTs != undefined) {
    await redisDriver.removeOlderPatches(zSetKey, ackTs);
  }

  return response;
}
