/// <reference types="vite/client" />

interface Window {
  /** dataviz-auth-client.js が提供する認証クライアント（読み込み前は未定義） */
  datavizSupabase?: import('./lib/toolHeader').DatavizSupabaseClient
  datavizApiUrl: string
}
