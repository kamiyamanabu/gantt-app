# Gantt App (OpenAPI -> Backend + React Frontend)

## 構成
- `backend`: OpenAPIからルート雛形を生成するExpress(TypeScript) API
- `frontend`: HTMLプロトタイプをReactへ展開した本実装

## 1. Backend

### セットアップ
```powershell
cd backend
npm install
```

### OpenAPIから雛形生成
```powershell
npm run generate:routes
```

生成先:
- `backend/src/generated/openapi-routes.ts`

### 開発起動
```powershell
npm run dev
```

### ビルド
```powershell
npm run build
npm start
```

## 2. PostgreSQLへDDL適用

DDL:
- `backend/migrations/001_init.sql`

### Dockerで適用（推奨）
```powershell
cd backend
docker compose up -d
```

### 既存PostgreSQLへ適用
```powershell
cd backend
./scripts/apply-ddl.ps1 -Host localhost -Port 5432 -Database gantt -User postgres
```

## 3. Frontend (React)

### セットアップと起動
```powershell
cd frontend
npm install
npm run dev
```

### ビルド
```powershell
npm run build
```

## 実装済み機能
- ロール切替（管理者/作業者）
- ガントバーのドラッグ移動（開始日/終了日を同時移動）
- バー右端リサイズ（終了日変更で工数日数を増減）
- FS依存の後続タスク自動シフト
- 初期状態リセット
- 差分表示（ベースライン終了日との差）

## 注意
この環境ではDockerエンジン未起動かつローカルPostgreSQLサーバー未起動のため、こちらで実DB反映の完了確認までは実行できていません。上記コマンドでDB起動後にDDLを適用してください。
