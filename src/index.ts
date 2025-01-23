import express, { Request, Response } from 'express';
import bodyParser from 'body-parser';
import * as dotenv from 'dotenv';
import pinohttp from 'pino-http';
import logger from './logger';

// Load .env file
dotenv.config();

import { requestTypes } from './utils/constants';
import { processEvent } from './functions/process';
import { Success } from './classes/success';
import { HttpError } from './classes/error';
import { initializePool } from './utils/deviceData/db/connection';

const app = express();
const port = process.env.PORT || 7575;

// Middleware to parse JSON bodies
app.use(bodyParser.json());
app.use(pinohttp({ logger }));

(async () => {
    try {
        await initializePool();
    } catch (error) {
        if (error instanceof Error) {
            console.error("Application startup failed:", error.message);
        } else {
            console.error("Application startup failed:", error);
        }
        process.exit(1);
    }
})();

// Simple route for testing
app.post('/ingress/:type', async (req: Request, res: Response) => {

    try {
        const type: string = req.params.type;
        if (!(type == requestTypes.PROX || type == requestTypes.MESH)) {
            req.log.error({ type }, `Unrecognized type provided to service.`);
            return res.status(400).send({
                message: 'Bad Request.'
            });
        }

        const bodyObject = req.body;
        const result: Success = await processEvent(bodyObject);
        return res.status(result.statusCode).json({
            message: result.message,
            ackTs: result.ackTs,
            settings: result.settings,
            cellLocation: result.cellLocation
        });

    } catch (err) {
        req.log.error(err, `Error processing event.`);
        if (err instanceof HttpError) {
            return res.status(err.statusCode).send({ message: err.message });
        }
        return res.status(500).send({ message: 'Internal Server Error.' });
    }

});

import { getSettingsResponse } from './utils/deviceData/fetchDeviceDataRedis'
// Even Simpler route for Device Settings Update
app.get('/patches/:id', async (req: Request, res: Response) => {
    try {
        // const { query } = req;
        const ackTsStr = req?.query?.ackTs;
        const ackTs : number | undefined = (ackTsStr != null && typeof ackTsStr === 'string'
            ? parseInt(ackTsStr)
            : undefined);

        const deviceSettings = await getSettingsResponse(req.params.id, ackTs) ?? {};
        const resCode : number = deviceSettings != null ? 200 : 204;
        return res.status(resCode).json(deviceSettings);
    } catch (err) {
        req.log.error(err, 'Error getting device settings.');
        if (err instanceof HttpError) {
            return res.status(err.statusCode).send({ message: err.message });
        }
        return res.status(500).send({ message: 'Internal Server Error.' });
    }
});

// Start the server
app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});
