from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field

Montant = Annotated[int, Field(ge=0, le=1_000_000_000)]
Nom = Annotated[str, Field(min_length=1, max_length=200)]


class Strict(BaseModel):
    # Refuse tout champ inattendu (protection contre l'affectation massive)
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Article(Strict):
    nom: Nom
    description: str | None = Field(None, max_length=5000)
    type: Literal["produit", "service"] = "produit"
    prix_achat: Montant | None = None
    prix_vente: Montant
    statut: Literal["brouillon", "publie", "archive"] = "brouillon"
    categorie_id: int | None = None  # sert au préfixe de la référence


class ArticleModif(Strict):
    nom: Nom | None = None
    description: str | None = Field(None, max_length=5000)
    prix_achat: Montant | None = None
    prix_vente: Montant | None = None
    statut: Literal["brouillon", "publie", "archive"] | None = None


class Categorie(Strict):
    nom: Nom
    slug: str = Field(pattern=r"^[a-z0-9-]{1,100}$")
    parent_id: int | None = None


class Ajustement(Strict):
    article_id: int
    variante_id: int | None = None
    delta: int = Field(ge=-100_000, le=100_000)
    motif: Nom


class Statut(Strict):
    statut: Literal["en_preparation", "terminee", "annulee"]


class Decision(Strict):
    decision: Literal["confirme", "rejete"]
