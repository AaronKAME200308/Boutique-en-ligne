from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from ..db import auditer, engine, lire, un
from ..schemas import Ajustement
from ..securite import permission

router = APIRouter(tags=["stock"])


@router.get("/stocks")
def lister(uid=Depends(permission("stock", "consulter"))):
    return lire("""select s.*, a.nom from stock s join article a on a.id = s.article_id
        order by s.quantite_disponible limit 200""")


@router.post("/stocks/ajustements")
def ajuster(x: Ajustement, uid=Depends(permission("stock", "modifier"))):
    if x.delta == 0:
        raise HTTPException(422, "Le delta ne peut pas être nul")
    p = {"a": x.article_id, "v": x.variante_id, "d": x.delta}
    with engine.begin() as c:
        c.execute(text("""insert into stock (article_id, variante_id) values (:a, :v)
            on conflict do nothing"""), p)
        r = c.execute(text("""update stock set quantite_physique = quantite_physique + :d
            where article_id = :a and variante_id is not distinct from :v
              and quantite_physique + :d >= quantite_reservee
            returning *"""), p).mappings().first()
        if not r:
            raise HTTPException(409, "Stock insuffisant")
        c.execute(text("""insert into mouvement_stock (stock_id, type, quantite, reference, acteur_id)
            values (:s, 'ajustement', :d, :m, :u)"""),
            {"s": r["id"], "d": x.delta, "m": x.motif, "u": uid})
        auditer(c, uid, "stock.ajuster", r["id"], x.model_dump())
    return dict(r)
