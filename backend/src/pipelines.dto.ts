import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  PipelineInput,
  RunStatus,
  TaskDefinition,
  TaskStatus,
  TaskType,
} from './workflow';

export class TaskDefinitionDto implements TaskDefinition {
  @ApiProperty({ type: String, example: 'task-1' })
  declare id: string;

  @ApiProperty({ type: String, example: 'Fetch records' })
  declare name: string;

  @ApiProperty({ type: String, enum: ['wait', 'fail'], example: 'wait' })
  declare type: TaskType;

  @ApiProperty({ type: [String], example: [] })
  declare dependsOn: string[];

  @ApiPropertyOptional({ type: Number, minimum: 0, maximum: 30000, example: 1000 })
  declare durationMs?: number;

  @ApiPropertyOptional({ type: String, example: 'This task was set to fail.' })
  declare failureMessage?: string;
}

export class PipelineInputDto implements PipelineInput {
  @ApiProperty({ type: String, example: 'Daily report' })
  declare name: string;

  @ApiProperty({ type: [TaskDefinitionDto] })
  declare tasks: TaskDefinitionDto[];
}

export class PipelineDto {
  @ApiProperty({ type: String, example: '2a8f3b68-5df3-4be0-92f8-7a9d66bb5d3f' })
  declare id: string;

  @ApiProperty({ type: String, example: 'Daily report' })
  declare name: string;

  @ApiProperty({ type: [TaskDefinitionDto] })
  declare tasks: TaskDefinitionDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  declare createdAt: string;

  @ApiPropertyOptional({
    type: String,
    enum: ['not_started', 'queued', 'running', 'succeeded', 'failed'],
  })
  declare latestRunStatus?: RunStatus | 'not_started';
}

export class TaskRunDto {
  @ApiProperty({ type: String, example: 'task-1' })
  declare taskId: string;

  @ApiProperty({ type: String, example: 'Fetch records' })
  declare taskName: string;

  @ApiProperty({ type: String, enum: ['pending', 'running', 'succeeded', 'failed', 'blocked'] })
  declare status: TaskStatus;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  declare startedAt?: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  declare finishedAt?: string;

  @ApiPropertyOptional({ type: Number, example: 1000 })
  declare durationMs?: number;

  @ApiPropertyOptional({ type: String, example: 'A dependency did not succeed.' })
  declare error?: string;
}

export class PipelineRunDto {
  @ApiProperty({ type: String, example: '6dd8993a-22e7-4c50-9bb6-8244ae179897' })
  declare id: string;

  @ApiProperty({ type: String, example: '2a8f3b68-5df3-4be0-92f8-7a9d66bb5d3f' })
  declare pipelineId: string;

  @ApiProperty({ type: String, example: 'Daily report' })
  declare pipelineName: string;

  @ApiProperty({ type: String, enum: ['queued', 'running', 'succeeded', 'failed'] })
  declare status: RunStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  declare createdAt: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  declare startedAt?: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  declare finishedAt?: string;

  @ApiProperty({ type: [TaskDefinitionDto] })
  declare taskDefinitions: TaskDefinitionDto[];

  @ApiProperty({ type: [TaskRunDto] })
  declare tasks: TaskRunDto[];
}
