/* AUTO-GENERATED FILE. DO NOT EDIT. */
export type HttpMethod = 'get' | 'post' | 'put' | 'delete' | 'patch';

export interface GeneratedRoute {
  method: HttpMethod;
  openApiPath: string;
  expressPath: string;
  operationId: string;
  summary: string;
}

export const generatedRoutes: GeneratedRoute[] = [
  {
    "method": "post",
    "openApiPath": "/auth/login",
    "expressPath": "/auth/login",
    "operationId": "post__auth_login",
    "summary": "ログイン"
  },
  {
    "method": "get",
    "openApiPath": "/projects/{projectId}/tasks",
    "expressPath": "/projects/:projectId/tasks",
    "operationId": "get__projects__projectId__tasks",
    "summary": "タスク一覧取得"
  },
  {
    "method": "put",
    "openApiPath": "/tasks/{taskId}/dates",
    "expressPath": "/tasks/:taskId/dates",
    "operationId": "put__tasks__taskId__dates",
    "summary": "開始日/終了日更新（FS自動調整含む）"
  },
  {
    "method": "put",
    "openApiPath": "/tasks/{taskId}/assignee",
    "expressPath": "/tasks/:taskId/assignee",
    "operationId": "put__tasks__taskId__assignee",
    "summary": "担当者変更（管理者のみ）"
  },
  {
    "method": "post",
    "openApiPath": "/projects/{projectId}/dependencies",
    "expressPath": "/projects/:projectId/dependencies",
    "operationId": "post__projects__projectId__dependencies",
    "summary": "依存関係(FS)追加（管理者のみ）"
  },
  {
    "method": "delete",
    "openApiPath": "/dependencies/{dependencyId}",
    "expressPath": "/dependencies/:dependencyId",
    "operationId": "delete__dependencies__dependencyId_",
    "summary": "依存関係削除（管理者のみ）"
  },
  {
    "method": "post",
    "openApiPath": "/projects/{projectId}/baseline/fix",
    "expressPath": "/projects/:projectId/baseline/fix",
    "operationId": "post__projects__projectId__baseline_fix",
    "summary": "ベースライン初回確定（管理者のみ）"
  },
  {
    "method": "get",
    "openApiPath": "/projects/{projectId}/baseline/diff",
    "expressPath": "/projects/:projectId/baseline/diff",
    "operationId": "get__projects__projectId__baseline_diff",
    "summary": "ベースライン差分取得"
  },
  {
    "method": "get",
    "openApiPath": "/projects/{projectId}/change-logs",
    "expressPath": "/projects/:projectId/change-logs",
    "operationId": "get__projects__projectId__change_logs",
    "summary": "変更履歴取得（管理者のみ）"
  }
];
