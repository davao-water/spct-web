/// <reference types="vite/client" />

declare module "*.svg?react" {
  import * as React from "react";
  const ReactComponent: React.FunctionComponent<React.SVGProps<SVGSVGElement>>;
  export default ReactComponent;
}
interface ImportMetaEnv {
  /** Supabase project URL; with the anon key, the app uses Supabase instead of the mock. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's public anon key (safe in the browser; RLS and the functions guard the data). */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
