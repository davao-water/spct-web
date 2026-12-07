import { createVar } from "@vanilla-extract/css";

export const createVars = <T extends readonly string[]>(keys: T) =>
  Object.fromEntries(keys.map((k) => [k, createVar()])) as {
    [K in T[number]]: ReturnType<typeof createVar>;
  };