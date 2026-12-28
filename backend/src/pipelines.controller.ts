import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { PipelinesService } from './pipelines.service';
import { PipelineDto, PipelineInputDto, PipelineRunDto } from './pipelines.dto';
import type { PipelineInput } from './workflow';

@ApiTags('pipelines')
@Controller('api')
export class PipelinesController {
  constructor(@Inject(PipelinesService) private readonly pipelines: PipelinesService) {}

  @Get('pipelines')
  @ApiOperation({ summary: 'List pipelines' })
  @ApiOkResponse({ type: PipelineDto, isArray: true })
  listPipelines() {
    return this.pipelines.getPipelines();
  }

  @Post('pipelines')
  @ApiOperation({ summary: 'Create a pipeline' })
  @ApiBody({ type: PipelineInputDto })
  @ApiCreatedResponse({ type: PipelineDto })
  @ApiBadRequestResponse({ description: 'The pipeline definition failed validation.' })
  createPipeline(@Body() input: PipelineInput) {
    return this.pipelines.createPipeline(input);
  }

  @Post('pipelines/:id/runs')
  @ApiOperation({ summary: 'Start a pipeline run' })
  @ApiParam({ name: 'id', description: 'Pipeline ID' })
  @ApiCreatedResponse({ type: PipelineRunDto })
  @ApiConflictResponse({ description: 'The pipeline already has an active run.' })
  @ApiNotFoundResponse({ description: 'The pipeline was not found.' })
  startRun(@Param('id') pipelineId: string) {
    return this.pipelines.startRun(pipelineId);
  }

  @Get('runs')
  @ApiOperation({ summary: 'List pipeline runs' })
  @ApiOkResponse({ type: PipelineRunDto, isArray: true })
  listRuns() {
    return this.pipelines.getRuns();
  }

  @Get('runs/:id')
  @ApiOperation({ summary: 'Get a pipeline run' })
  @ApiParam({ name: 'id', description: 'Run ID' })
  @ApiOkResponse({ type: PipelineRunDto })
  @ApiNotFoundResponse({ description: 'The run was not found.' })
  getRun(@Param('id') runId: string) {
    return this.pipelines.getRun(runId);
  }

  @Get('events')
  @ApiOperation({ summary: 'Stream dashboard updates' })
  @ApiProduces('text/event-stream')
  @ApiOkResponse({ description: 'Dashboard snapshots are sent every 750 milliseconds.' })
  events(@Res() res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendDashboard = () => {
      res.write(`data: ${JSON.stringify(this.pipelines.getDashboard())}\n\n`);
    };

    sendDashboard();
    const interval = setInterval(sendDashboard, 750);
    res.on('close', () => {
      clearInterval(interval);
      res.end();
    });
  }
}
