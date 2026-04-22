import type { Request, Response } from 'express';

export function login(_req: Request, res: Response): void {
  res.status(200).json({
    token: 'dev-token',
    user: {
      id: 201,
      name: '田中',
      role: 'admin'
    }
  });
}
