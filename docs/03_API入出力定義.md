# API入出力定義書

- 対象: ガントチャート計画管理システム
- 版: v0.1
- 作成日: 2026-04-05
- データ形式: JSON
- 日付形式: YYYY-MM-DD

## 1. 共通仕様
- 認証: Bearerトークン
- 認可: ロール(admin, worker)
- タイムゾーン: Asia/Tokyo
- エラー形式:

```json
{
  "errorCode": "E40301",
  "message": "Permission denied",
  "details": {}
}
```

## 2. 認証API

### 2.1 POST /auth/login
- 概要: ログイン
- 権限: 誰でも

Request
```json
{
  "userId": "worker01",
  "password": "********"
}
```

Response 200
```json
{
  "token": "jwt-token",
  "user": {
    "id": 101,
    "name": "Yamada",
    "role": "worker"
  }
}
```

Response 401
```json
{
  "errorCode": "E40101",
  "message": "Authentication failed",
  "details": {}
}
```

## 3. タスク取得API

### 3.1 GET /projects/{projectId}/tasks
- 概要: ガント表示用タスク一覧取得
- 権限: admin, worker

Response 200
```json
{
  "project": {
    "id": 1,
    "name": "Sample Project",
    "baselineFixedAt": "2026-04-01"
  },
  "tasks": [
    {
      "id": 1001,
      "name": "要件定義",
      "assigneeUserId": 201,
      "startDate": "2026-04-06",
      "endDate": "2026-04-10",
      "effortDays": 5,
      "baseline": {
        "startDate": "2026-04-05",
        "endDate": "2026-04-09",
        "assigneeUserId": 201,
        "effortDays": 5
      },
      "diff": {
        "delayDays": 1,
        "assigneeChanged": false,
        "effortDiffDays": 0
      }
    }
  ],
  "dependencies": [
    {
      "id": 5001,
      "predecessorTaskId": 1001,
      "successorTaskId": 1002,
      "type": "FS"
    }
  ]
}
```

## 4. 日程更新API

### 4.1 PUT /tasks/{taskId}/dates
- 概要: 開始日/終了日更新 + FS自動調整
- 権限: admin, worker
- 制約: workerは本APIのみ許可(他項目更新不可)

Request
```json
{
  "startDate": "2026-04-11",
  "endDate": "2026-04-14",
  "version": 7
}
```

Response 200
```json
{
  "updatedTask": {
    "id": 1002,
    "startDate": "2026-04-11",
    "endDate": "2026-04-14",
    "version": 8
  },
  "autoShiftedTasks": [
    {
      "id": 1003,
      "startDate": "2026-04-15",
      "endDate": "2026-04-18"
    }
  ]
}
```

Response 409 (競合)
```json
{
  "errorCode": "E40901",
  "message": "Version conflict",
  "details": {
    "currentVersion": 8
  }
}
```

Response 409 (循環依存)
```json
{
  "errorCode": "E40902",
  "message": "Circular dependency detected",
  "details": {
    "taskId": 1002
  }
}
```

## 5. 担当者変更API

### 5.1 PUT /tasks/{taskId}/assignee
- 概要: 担当者組み換え
- 権限: admin

Request
```json
{
  "assigneeUserId": 205,
  "version": 8
}
```

Response 200
```json
{
  "taskId": 1002,
  "assigneeUserId": 205,
  "version": 9
}
```

Response 403
```json
{
  "errorCode": "E40301",
  "message": "Permission denied",
  "details": {}
}
```

## 6. 依存関係API

### 6.1 POST /projects/{projectId}/dependencies
- 概要: FS依存の追加
- 権限: admin

Request
```json
{
  "predecessorTaskId": 1001,
  "successorTaskId": 1002,
  "type": "FS"
}
```

Response 201
```json
{
  "id": 5001,
  "predecessorTaskId": 1001,
  "successorTaskId": 1002,
  "type": "FS"
}
```

### 6.2 DELETE /dependencies/{dependencyId}
- 概要: 依存削除
- 権限: admin

Response 204
- ボディなし

## 7. ベースラインAPI

### 7.1 POST /projects/{projectId}/baseline/fix
- 概要: ベースライン初回確定
- 権限: admin
- 制約: 1回のみ成功

Request
```json
{}
```

Response 200
```json
{
  "projectId": 1,
  "baselineFixedAt": "2026-04-05T10:30:00+09:00",
  "taskCount": 128
}
```

Response 409
```json
{
  "errorCode": "E40903",
  "message": "Baseline already fixed",
  "details": {
    "baselineFixedAt": "2026-04-01T09:00:00+09:00"
  }
}
```

### 7.2 GET /projects/{projectId}/baseline/diff
- 概要: ベースライン差分取得
- 権限: admin, worker

Response 200
```json
{
  "projectId": 1,
  "summary": {
    "delayedTaskCount": 12,
    "changedAssigneeTaskCount": 4,
    "effortDiffTotalDays": 9
  },
  "items": [
    {
      "taskId": 1002,
      "delayDays": 2,
      "assigneeChanged": true,
      "effortDiffDays": 1
    }
  ]
}
```

## 8. 変更履歴API

### 8.1 GET /projects/{projectId}/change-logs
- 概要: 変更履歴取得
- 権限: admin

Query Parameters
- page
- pageSize
- from
- to
- changeType

Response 200
```json
{
  "page": 1,
  "pageSize": 50,
  "total": 234,
  "items": [
    {
      "id": 9001,
      "changedAt": "2026-04-05T11:00:00+09:00",
      "changedByUserId": 101,
      "taskId": 1002,
      "changeType": "UPDATE_DATES",
      "isAutoShift": false,
      "before": {
        "startDate": "2026-04-10",
        "endDate": "2026-04-13"
      },
      "after": {
        "startDate": "2026-04-11",
        "endDate": "2026-04-14"
      }
    }
  ]
}
```

## 9. バリデーション仕様
- 開始日 <= 終了日
- 日付フォーマットはYYYY-MM-DD
- 依存タイプはFS固定
- workerは開始日/終了日以外の更新不可
- version不一致時はE40901

## 10. HTTPステータス運用
- 200: 正常
- 201: 作成成功
- 204: 削除成功
- 400: 入力不正
- 401: 未認証
- 403: 権限不足
- 404: 対象なし
- 409: 業務競合/制約違反
- 500: サーバー内部エラー
