import "./styles/common/global.css.ts";
// Ant Design v5 needs this shim under React 19 (static message/modal APIs,
// wave effect). Must load before any antd component renders — do not remove.
import "@ant-design/v5-patch-for-react-19";

import App from "./App.tsx";
import { createRoot } from "react-dom/client";

createRoot(document.getElementById("root")!).render(<App />);
