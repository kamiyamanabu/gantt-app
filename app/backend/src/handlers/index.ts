import type { Request, Response } from 'express';

import { login } from './auth.js';
import { getProjectTasks, updateTaskDates } from './tasks.js';

export function notImplemented(operationId: string) {
  return (_req: Request, res: Response) => {
    res.status(501).json({
      message: `Not implemented yet: ${operationId}`
    });
  };
}

export const implementedHandlers: Record<string, (_req: Request, res: Response) => void | Promise<void>> = {
  post__auth_login: login,
  get__projects__projectId__tasks: getProjectTasks,
  put__tasks__taskId__dates: updateTaskDates
};
