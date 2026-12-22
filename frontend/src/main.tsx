import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { MotionConfig } from "motion/react";
import App from "./App";
import AdminLayout from "./admin/Layout";
import { Accueil, Articles, Commandes, Paiements, Stocks, Utilisateurs } from "./admin/Pages";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Accueil />} />
            <Route path="articles" element={<Articles />} />
            <Route path="stocks" element={<Stocks />} />
            <Route path="commandes" element={<Commandes />} />
            <Route path="paiements" element={<Paiements />} />
            <Route path="utilisateurs" element={<Utilisateurs />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);
