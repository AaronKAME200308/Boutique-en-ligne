import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { MotionConfig } from "motion/react";
import App from "./App";
import { Adresses, Catalogue, Commandes, Login, Missions, Panier } from "./boutique/Pages";
import AdminLayout from "./admin/Layout";
import { Accueil, Commandes as AdminCommandes, Paiements, Utilisateurs } from "./admin/Pages";
import { Justificatifs } from "./admin/Modules";
import { Erreur, Garde, Ouverture } from "./etats";
import { ListeProduits } from "./admin/produits/Liste";
import { FicheProduit } from "./admin/produits/Fiche";
import { Livraisons } from "./admin/livraisons/Page";
import { Gestion } from "./admin/gestion/Page";
import { Sav } from "./admin/sav/Page";
import { Promotions } from "./admin/promotions/Page";
import { Categories } from "./admin/categories/Page";
import { Stocks } from "./admin/stocks/Page";
import { ReglagesAccueil } from "./admin/reglages/Accueil";
import { Boutique } from "./admin/reglages/Boutique";
import { Roles } from "./admin/reglages/Roles";
import { Contenu } from "./admin/reglages/Contenu";
import { Taxes } from "./admin/reglages/Taxes";
import { Journal } from "./admin/reglages/Journal";
import { Produit } from "./boutique/ProduitDetail";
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
            <Route path="articles" element={<ListeProduits />} />
            <Route path="articles/:id" element={<FicheProduit />} />
            <Route path="categories" element={<Categories />} />
            <Route path="justificatifs" element={<Justificatifs />} />
            <Route path="stocks" element={<Stocks />} />
            <Route path="commandes" element={<AdminCommandes />} />
            <Route path="paiements" element={<Paiements />} />
            <Route path="livraisons" element={<Livraisons />} />
            <Route path="sav" element={<Sav />} />
            <Route path="promotions" element={<Promotions />} />
            <Route path="gestion" element={<Gestion />} />
            <Route path="utilisateurs" element={<Utilisateurs />} />
            <Route path="reglages" element={<ReglagesAccueil />} />
            <Route path="reglages/boutique" element={<Boutique />} />
            <Route path="reglages/roles" element={<Roles />} />
            <Route path="reglages/contenu" element={<Contenu />} />
            <Route path="reglages/taxes" element={<Taxes />} />
            <Route path="reglages/journal" element={<Journal />} />
            <Route path="*" element={<Erreur type="introuvable" />} />
          </Route>
        </Routes>
        </Garde></Ouverture>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);