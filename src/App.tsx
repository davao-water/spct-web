import { QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider, theme } from "antd";
import { useAppHook } from "./hook/app/app.hook";
import View from "./View";

export const { useToken, defaultAlgorithm, darkAlgorithm } = theme;

const App = () => {
  const { config, queryClient } = useAppHook();

  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider theme={config}>
        <View />
      </ConfigProvider>
    </QueryClientProvider>
  );
};

export default App;
