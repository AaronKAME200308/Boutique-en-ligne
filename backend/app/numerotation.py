import re
import unicodedata

from sqlalchemy import text


def normaliser(texte: str) -> str:
    """Majuscules sans accents ni symboles : « Été bleu » devient ETEBLEU."""
    sans_accents = unicodedata.normalize("NFD", texte).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Z0-9]", "", sans_accents.upper())


def reference_article(c, categorie: str | None) -> str:
    prefixe = normaliser(categorie or "")[:3] or "ART"
    while True:
        # La mise à jour verrouille le compteur : pas de doublon en cas d'ajouts simultanés
        n = c.execute(text("""insert into compteur (prefixe) values (:p)
            on conflict (prefixe) do update set valeur = compteur.valeur + 1
            returning valeur"""), {"p": prefixe}).scalar_one()
        reference = f"{prefixe}-{n:04d}"
        if not c.execute(text("select 1 from article where reference = :r"), {"r": reference}).first():
            return reference


def code_variante(c, article_id: int, valeurs: list[int]) -> str:
    reference = c.execute(text("select reference from article where id = :i"),
                          {"i": article_id}).scalar_one()
    noms = c.execute(text("""select valeur from valeur_attribut where id = any(:v)
        order by attribut_id"""), {"v": valeurs}).scalars().all()
    base = "-".join([reference, *filter(None, (normaliser(n) for n in noms))])
    code, n = base, 1
    while c.execute(text("select 1 from variante_article where sku = :s"), {"s": code}).first():
        n += 1
        code = f"{base}-{n}"
    return code
