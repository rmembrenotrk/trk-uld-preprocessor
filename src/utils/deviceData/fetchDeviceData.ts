import { performance } from 'node:perf_hooks';
import logger from '../../logger';
import {
  getLatestPatches,
  removeOlderPatches
} from './redis/redisUtil';

// interface RedisPerformanceLog {
//   api: string,
//   zRangeWithScoresTime: string,
//   zRemRangeTime: string
// }

function constructDiffResponse(patches: string[]) {
  /**
   * In node-redis 3.x Sorted Sets are returned as an Array of strings
   * Object Structure: ["Value1", "Score1", "Value2", "Score2", ...]
   */
  const lastIndex : number = patches.length - 1; // Last value in the array is the highest Score
  const maxTs : number = parseInt(patches[lastIndex]);
  let diff = {};

  for (let i = lastIndex - 1; i >= 0; i -= 2) {
    /**
     * Iterate from "patches[patches.length - 2]" to "patches[0]" to get the Values in DESCENDING order
     * Skip over all Scores at the odd indices via "i -= 2"
     */
    const patchObj = JSON.parse(patches[i]);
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
  performance.mark('zRangeWithScoresStart');
  const latestPatches : string[] = await getLatestPatches(zSetKey, ackTs);
  performance.mark('zRangeWithScoresEnd');
  let response;

  if (latestPatches && latestPatches.length > 0) {
    response = constructDiffResponse(latestPatches);
  }

  if (ackTs != undefined) {
    performance.mark('zRemRangeStart');
    removeOlderPatches(zSetKey, ackTs)
      .then(() => {
        performance.mark('zRemRangeEnd');
        const zScores = performance.measure('zRangeWithScoresTime', 'zRangeWithScoresStart', 'zRangeWithScoresEnd');
        const zRemovePerf = performance.measure('zRemRangeTime', 'zRemRangeStart', 'zRemRangeEnd');

        // const logObject : RedisPerformanceLog = {
        //   api: 'Redis',
        //   zRangeWithScoresTime: zScores.duration.toFixed(2),
        //   zRemRangeTime: zRemovePerf.duration.toFixed(2)
        // };
        logger.info({
          api: 'Redis',
          zRangeWithScoresTime: zScores.duration.toFixed(2),
          zRemRangeTime: zRemovePerf.duration.toFixed(2)
        });

        // const measures : Array<PerformanceEntry>;
        // for (const measure of performance.getEntriesByType('measure')) {
          // console.log(`${measure.name}:`, `${measure.duration.toFixed(2)} ms`);
          // logger.info({ apiCall: measure.name, timeTaken: measure.duration.toFixed(2) });
          // logger.info(`${measure.name}: ${measure.duration.toFixed(2)} ms`);
        // };
      })
      .catch((err : Error) => logger.error(err, 'Error clearing older patches'));
  }

  return response;
}
