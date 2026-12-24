import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { MotionConfig } from "motion/react";
import App from "./App";
import { Adresses, Catalogue, Commandes, Login, Missions, Panier, Produit } from "./boutique/Pages";
import AdminLayout from "./admin/Layout";
import { Accueil, Articles, Commandes as AdminCommandes, Paiements, Stocks, Utilisateurs } from "./admin/Pages";
import { Declinaisons, Gestion, Livraisons, Promotions, Reglages, Sav } from "./admin/Modules";
import { Erreur, Garde, Ouverture } from "./etats";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Ouverture><Garde>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<Catalogue />} />
            <Route path="produits/:id" element={<Produit />} />
            <Route path="connexion" element={<Login />} />
            <Route path="panier" element={<Panier />} />
            <Route path="commandes" element={<Commandes />} />
            <Route path="adresses" element={<Adresses />} />
            <Route path="livreur" element={<Missions />} />
            <Route path="*" element={<Erreur type="introuvable" />} />
          </Route>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Accueil />} />
            <Route path="articles" element={<Articles />} />
            <Route path="declinaisons" element={<Declinaisons />} />
            <Route path="stocks" element={<Stocks />} />
            <Route path="commandes" element={<AdminCommandes />} />
            <Route path="paiements" element={<Paiements />} />
            <Route path="livraisons" element={<Livraisons />} />
            <Route path="sav" element={<Sav />} />
            <Route path="promotions" element={<Promotions />} />
            <Route path="gestion" element={<Gestion />} />
            <Route path="utilisateurs" element={<Utilisateurs />} />
            <Route path="reglages" element={<Reglages />} />
            <Route path="*" element={<Erreur type="introuvable" />} />
          </Route>
        </Routes>
        </Garde></Ouverture>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);
