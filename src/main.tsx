import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { DemoProvider } from "./demo/DemoProvider";
import { StoreProvider } from "./state/store";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoProvider>
      <StoreProvider>
        <App />
      </StoreProvider>
    </DemoProvider>
  </StrictMode>,
);
