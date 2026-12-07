import { QueryClient } from "@tanstack/react-query";
import { useThemeStore } from "../../store/common/theme.store";

// One client for the app. No retries — a failed call is shown to the user
// rather than silently repeated — and a short gcTime, so data for a screen
// that was left is dropped soon after.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60000,
      gcTime: 5000,
      retry: false,
    },
  },
});

export const useAppHook = () => {
  const config = useThemeStore((state) => state.theme);

  return {
    config,
    queryClient,
  };
};
