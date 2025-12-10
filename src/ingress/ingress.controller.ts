import {
  Controller,
  Logger,
  Post,
  Body,
  Param,
  HttpStatus,
  HttpException,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { Span } from 'nestjs-ddtrace';
import { IngressService } from './ingress.service';
import { requestTypes } from '../utils/constants';
import { Success } from '../classes/success';

@Controller()
@Span()
export class IngressController {
  private readonly logger = new Logger(IngressController.name);

  constructor(private readonly ingressService: IngressService) {}

  @Post('/ingress/:type')
  public async ingressEvent(
    @Body() body: any,
    @Param('type') type: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      if (!(type === requestTypes.PROX || type === requestTypes.MESH)) {
        const errorMessage = 'Unrecognized type provided to service.';
        this.logger.error({
          msg: errorMessage,
          type,
        });

        res.status(HttpStatus.BAD_REQUEST)
        return 'Bad Request.';
      }

      /**
       * Emulate Function app:
       * 1. Send "200" response code on success
       * 2. Return responses as text strings instead of JSON
       */
      const result: Success = await this.ingressService.processEvent(body);
      res.status(result.statusCode);
      return result.message;
    } catch (err) {
      this.logger.error({
        msg: 'Error processing event.',
        err,
      });
      /**
       * Emulate Function app and extract code / message from the Nest Exception
       */
      if (err instanceof HttpException) {
        res.status(err.getStatus())
        return err.message;
      }
      
      res.status(HttpStatus.INTERNAL_SERVER_ERROR)
      return 'Failed to process request.';
    }
  }
}
