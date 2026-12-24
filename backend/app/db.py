import json, os
from dotenv import load_dotenv
from fastapi import HTTPException
from sqlalchemy import create_engine, text

load_dotenv()
engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True, pool_size=5, max_overflow=5)


def lire(sql, **p):
    with engine.connect() as c:
        return [dict(r) for r in c.execute(text(sql), p).mappings()]


def un(c, sql, /, **p):
    """Une ligne dans la transaction en cours, sinon 404."""
    r = c.execute(text(sql), p).mappings().first()
    if not r:
        raise HTTPException(404, "Introuvable")
    return dict(r)


def auditer(c, acteur, operation, reference, details=None):
    c.execute(text("""insert into journal_audit (acteur_id, operation, reference, details)
        values (:a, :o, :r, cast(:d as jsonb))"""),
        {"a": acteur, "o": operation, "r": str(reference), "d": json.dumps(details, default=str)})
