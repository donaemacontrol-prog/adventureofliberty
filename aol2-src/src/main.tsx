import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// AOL2 transplantado do espaço para o site oficial (29/12/2026).
import { App2 } from "./aol2/App2";
import "./theme.css";
// Menu GECO: mesmo CSS das páginas estáticas (fonte única do visual).
import "../../css/menu-oficial.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
});

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("missing #root element");
}

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App2 />
    </QueryClientProvider>
  </StrictMode>,
);
