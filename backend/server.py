from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, date
from bson import ObjectId
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'facturium')]

# Create the main app
app = FastAPI(title="FACTURIUM API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ==================== ENUMS ====================
class TypeClient(str, Enum):
    B2B = "B2B"
    B2C = "B2C"

class StatutDevis(str, Enum):
    BROUILLON = "BROUILLON"
    ENVOYE = "ENVOYE"
    ACCEPTE = "ACCEPTE"
    REFUSE = "REFUSE"
    TRANSFORME = "TRANSFORME"

class StatutFacture(str, Enum):
    BROUILLON = "BROUILLON"
    EMISE = "EMISE"
    PAYEE = "PAYEE"
    ANNULEE = "ANNULEE"

class TypeTransaction(str, Enum):
    B2B = "B2B"
    B2C = "B2C"
    EXPORT = "EXPORT"

class StatutEReporting(str, Enum):
    A_FAIRE = "A_FAIRE"
    ENVOYE = "ENVOYE"
    ACCEPTE = "ACCEPTE"
    REFUSE = "REFUSE"

# ==================== MODELS ====================

# Client Models
class ClientBase(BaseModel):
    type_client: TypeClient
    raison_sociale: Optional[str] = None
    nom: Optional[str] = None
    prenom: Optional[str] = None
    siret: Optional[str] = None
    tva_intracom: Optional[str] = None
    adresse_ligne1: Optional[str] = None
    adresse_ligne2: Optional[str] = None
    code_postal: Optional[str] = None
    ville: Optional[str] = None
    pays: str = "France"
    email: Optional[str] = None
    telephone: Optional[str] = None

class ClientCreate(ClientBase):
    pass

class Client(ClientBase):
    id: str = Field(alias="_id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True

# Article Models
class ArticleBase(BaseModel):
    reference: Optional[str] = None
    libelle: str
    description: Optional[str] = None
    prix_unitaire_ht: float
    taux_tva: float = 20.0

class ArticleCreate(ArticleBase):
    pass

class Article(ArticleBase):
    id: str = Field(alias="_id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True

# Ligne Devis/Facture Models
class LigneBase(BaseModel):
    article_id: Optional[str] = None
    description: Optional[str] = None
    quantite: float
    prix_unitaire_ht: float
    taux_tva: float = 20.0

class LigneCalculee(LigneBase):
    total_ligne_ht: float = 0
    total_ligne_tva: float = 0
    total_ligne_ttc: float = 0

# Devis Models
class DevisBase(BaseModel):
    client_id: str
    date_validite: Optional[str] = None
    conditions: Optional[str] = None
    lignes: List[LigneBase]

class DevisCreate(DevisBase):
    pass

class Devis(BaseModel):
    id: str = Field(alias="_id")
    numero: str
    client_id: str
    date_devis: str
    date_validite: Optional[str] = None
    statut: StatutDevis = StatutDevis.BROUILLON
    total_ht: float = 0
    total_tva: float = 0
    total_ttc: float = 0
    conditions: Optional[str] = None
    lignes: List[LigneCalculee] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True

# Facture Models
class FactureBase(BaseModel):
    client_id: str
    devis_id: Optional[str] = None
    date_echeance: Optional[str] = None
    mode_paiement: Optional[str] = None
    type_transaction: TypeTransaction = TypeTransaction.B2B
    lignes: List[LigneBase]

class FactureCreate(FactureBase):
    pass

class Facture(BaseModel):
    id: str = Field(alias="_id")
    numero: str
    devis_id: Optional[str] = None
    client_id: str
    date_facture: str
    date_echeance: Optional[str] = None
    statut: StatutFacture = StatutFacture.BROUILLON
    mode_paiement: Optional[str] = None
    total_ht: float = 0
    total_tva: float = 0
    total_ttc: float = 0
    devise: str = "EUR"
    type_transaction: TypeTransaction = TypeTransaction.B2B
    statut_e_reporting: StatutEReporting = StatutEReporting.A_FAIRE
    lignes: List[LigneCalculee] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True

# Paiement Models
class PaiementBase(BaseModel):
    facture_id: str
    date_paiement: str
    montant: float
    mode_paiement: Optional[str] = None
    reference_externe: Optional[str] = None

class PaiementCreate(PaiementBase):
    pass

class Paiement(PaiementBase):
    id: str = Field(alias="_id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True

# Dashboard Stats
class DashboardStats(BaseModel):
    total_clients: int = 0
    total_articles: int = 0
    devis_en_cours: int = 0
    factures_emises: int = 0
    factures_payees: int = 0
    ca_mois: float = 0
    ca_annee: float = 0

# ==================== HELPER FUNCTIONS ====================

def calculer_totaux_lignes(lignes: List[LigneBase]) -> tuple:
    """Calcule les totaux pour une liste de lignes"""
    total_ht = 0
    total_tva = 0
    lignes_calculees = []
    
    for ligne in lignes:
        ligne_ht = ligne.quantite * ligne.prix_unitaire_ht
        ligne_tva = ligne_ht * (ligne.taux_tva / 100)
        ligne_ttc = ligne_ht + ligne_tva
        
        total_ht += ligne_ht
        total_tva += ligne_tva
        
        lignes_calculees.append(LigneCalculee(
            article_id=ligne.article_id,
            description=ligne.description,
            quantite=ligne.quantite,
            prix_unitaire_ht=ligne.prix_unitaire_ht,
            taux_tva=ligne.taux_tva,
            total_ligne_ht=round(ligne_ht, 2),
            total_ligne_tva=round(ligne_tva, 2),
            total_ligne_ttc=round(ligne_ttc, 2)
        ))
    
    return lignes_calculees, round(total_ht, 2), round(total_tva, 2), round(total_ht + total_tva, 2)

async def generer_numero_devis() -> str:
    """Génère un numéro de devis unique"""
    year = datetime.now().year
    prefix = f"DEV-{year}-"
    
    last_devis = await db.devis.find_one(
        {"numero": {"$regex": f"^{prefix}"}},
        sort=[("numero", -1)]
    )
    
    if last_devis:
        last_num = int(last_devis["numero"].split("-")[-1])
        next_num = last_num + 1
    else:
        next_num = 1
    
    return f"{prefix}{str(next_num).zfill(5)}"

async def generer_numero_facture() -> str:
    """Génère un numéro de facture unique"""
    year = datetime.now().year
    prefix = f"FAC-{year}-"
    
    last_facture = await db.factures.find_one(
        {"numero": {"$regex": f"^{prefix}"}},
        sort=[("numero", -1)]
    )
    
    if last_facture:
        last_num = int(last_facture["numero"].split("-")[-1])
        next_num = last_num + 1
    else:
        next_num = 1
    
    return f"{prefix}{str(next_num).zfill(5)}"

# ==================== ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "Bienvenue sur FACTURIUM API", "version": "1.0.0"}

# ==================== DASHBOARD ====================

@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats():
    """Récupère les statistiques du tableau de bord"""
    now = datetime.now()
    debut_mois = datetime(now.year, now.month, 1)
    debut_annee = datetime(now.year, 1, 1)
    
    total_clients = await db.clients.count_documents({})
    total_articles = await db.articles.count_documents({})
    devis_en_cours = await db.devis.count_documents({"statut": {"$in": ["BROUILLON", "ENVOYE"]}})
    factures_emises = await db.factures.count_documents({"statut": "EMISE"})
    factures_payees = await db.factures.count_documents({"statut": "PAYEE"})
    
    # CA du mois
    pipeline_mois = [
        {"$match": {"statut": "PAYEE", "created_at": {"$gte": debut_mois}}},
        {"$group": {"_id": None, "total": {"$sum": "$total_ttc"}}}
    ]
    ca_mois_result = await db.factures.aggregate(pipeline_mois).to_list(1)
    ca_mois = ca_mois_result[0]["total"] if ca_mois_result else 0
    
    # CA de l'année
    pipeline_annee = [
        {"$match": {"statut": "PAYEE", "created_at": {"$gte": debut_annee}}},
        {"$group": {"_id": None, "total": {"$sum": "$total_ttc"}}}
    ]
    ca_annee_result = await db.factures.aggregate(pipeline_annee).to_list(1)
    ca_annee = ca_annee_result[0]["total"] if ca_annee_result else 0
    
    return DashboardStats(
        total_clients=total_clients,
        total_articles=total_articles,
        devis_en_cours=devis_en_cours,
        factures_emises=factures_emises,
        factures_payees=factures_payees,
        ca_mois=ca_mois,
        ca_annee=ca_annee
    )

# ==================== CLIENTS ====================

@api_router.post("/clients", response_model=Client)
async def create_client(client: ClientCreate):
    """Créer un nouveau client"""
    client_dict = client.model_dump()
    client_dict["_id"] = str(ObjectId())
    client_dict["created_at"] = datetime.utcnow()
    
    await db.clients.insert_one(client_dict)
    return Client(**client_dict)

@api_router.get("/clients", response_model=List[Client])
async def get_clients(
    type_client: Optional[TypeClient] = None,
    search: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des clients"""
    query = {}
    if type_client:
        query["type_client"] = type_client.value
    if search:
        query["$or"] = [
            {"raison_sociale": {"$regex": search, "$options": "i"}},
            {"nom": {"$regex": search, "$options": "i"}},
            {"prenom": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    clients = await db.clients.find(query).limit(limit).to_list(limit)
    return [Client(**c) for c in clients]

@api_router.get("/clients/{client_id}", response_model=Client)
async def get_client(client_id: str):
    """Récupérer un client par son ID"""
    client = await db.clients.find_one({"_id": client_id})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    return Client(**client)

@api_router.put("/clients/{client_id}", response_model=Client)
async def update_client(client_id: str, client: ClientCreate):
    """Mettre à jour un client"""
    existing = await db.clients.find_one({"_id": client_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Client introuvable")
    
    update_data = client.model_dump()
    await db.clients.update_one({"_id": client_id}, {"$set": update_data})
    
    updated = await db.clients.find_one({"_id": client_id})
    return Client(**updated)

@api_router.delete("/clients/{client_id}")
async def delete_client(client_id: str):
    """Supprimer un client"""
    result = await db.clients.delete_one({"_id": client_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Client introuvable")
    return {"message": "Client supprimé"}

# ==================== ARTICLES ====================

@api_router.post("/articles", response_model=Article)
async def create_article(article: ArticleCreate):
    """Créer un nouvel article"""
    article_dict = article.model_dump()
    article_dict["_id"] = str(ObjectId())
    article_dict["created_at"] = datetime.utcnow()
    
    # Générer référence si non fournie
    if not article_dict.get("reference"):
        count = await db.articles.count_documents({})
        article_dict["reference"] = f"ART-{str(count + 1).zfill(4)}"
    
    await db.articles.insert_one(article_dict)
    return Article(**article_dict)

@api_router.get("/articles", response_model=List[Article])
async def get_articles(
    search: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des articles"""
    query = {}
    if search:
        query["$or"] = [
            {"reference": {"$regex": search, "$options": "i"}},
            {"libelle": {"$regex": search, "$options": "i"}}
        ]
    
    articles = await db.articles.find(query).limit(limit).to_list(limit)
    return [Article(**a) for a in articles]

@api_router.get("/articles/{article_id}", response_model=Article)
async def get_article(article_id: str):
    """Récupérer un article par son ID"""
    article = await db.articles.find_one({"_id": article_id})
    if not article:
        raise HTTPException(status_code=404, detail="Article introuvable")
    return Article(**article)

@api_router.put("/articles/{article_id}", response_model=Article)
async def update_article(article_id: str, article: ArticleCreate):
    """Mettre à jour un article"""
    existing = await db.articles.find_one({"_id": article_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Article introuvable")
    
    update_data = article.model_dump()
    await db.articles.update_one({"_id": article_id}, {"$set": update_data})
    
    updated = await db.articles.find_one({"_id": article_id})
    return Article(**updated)

@api_router.delete("/articles/{article_id}")
async def delete_article(article_id: str):
    """Supprimer un article"""
    result = await db.articles.delete_one({"_id": article_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Article introuvable")
    return {"message": "Article supprimé"}

# ==================== DEVIS ====================

@api_router.post("/devis", response_model=Devis)
async def create_devis(devis: DevisCreate):
    """Créer un nouveau devis"""
    # Vérifier le client
    client = await db.clients.find_one({"_id": devis.client_id})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    
    # Calculer les totaux
    lignes_calculees, total_ht, total_tva, total_ttc = calculer_totaux_lignes(devis.lignes)
    
    # Générer le numéro
    numero = await generer_numero_devis()
    
    devis_dict = {
        "_id": str(ObjectId()),
        "numero": numero,
        "client_id": devis.client_id,
        "date_devis": datetime.now().strftime("%Y-%m-%d"),
        "date_validite": devis.date_validite,
        "statut": StatutDevis.BROUILLON.value,
        "total_ht": total_ht,
        "total_tva": total_tva,
        "total_ttc": total_ttc,
        "conditions": devis.conditions,
        "lignes": [l.model_dump() for l in lignes_calculees],
        "created_at": datetime.utcnow()
    }
    
    await db.devis.insert_one(devis_dict)
    return Devis(**devis_dict)

@api_router.get("/devis", response_model=List[Devis])
async def get_devis_list(
    statut: Optional[StatutDevis] = None,
    client_id: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des devis"""
    query = {}
    if statut:
        query["statut"] = statut.value
    if client_id:
        query["client_id"] = client_id
    
    devis_list = await db.devis.find(query).sort("created_at", -1).limit(limit).to_list(limit)
    return [Devis(**d) for d in devis_list]

@api_router.get("/devis/{devis_id}", response_model=Devis)
async def get_devis(devis_id: str):
    """Récupérer un devis par son ID"""
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    return Devis(**devis)

@api_router.put("/devis/{devis_id}", response_model=Devis)
async def update_devis(devis_id: str, devis: DevisCreate):
    """Mettre à jour un devis"""
    existing = await db.devis.find_one({"_id": devis_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    if existing["statut"] not in ["BROUILLON"]:
        raise HTTPException(status_code=400, detail="Seuls les devis en brouillon peuvent être modifiés")
    
    # Recalculer les totaux
    lignes_calculees, total_ht, total_tva, total_ttc = calculer_totaux_lignes(devis.lignes)
    
    update_data = {
        "client_id": devis.client_id,
        "date_validite": devis.date_validite,
        "conditions": devis.conditions,
        "lignes": [l.model_dump() for l in lignes_calculees],
        "total_ht": total_ht,
        "total_tva": total_tva,
        "total_ttc": total_ttc
    }
    
    await db.devis.update_one({"_id": devis_id}, {"$set": update_data})
    updated = await db.devis.find_one({"_id": devis_id})
    return Devis(**updated)

@api_router.post("/devis/{devis_id}/envoyer", response_model=Devis)
async def envoyer_devis(devis_id: str):
    """Marquer un devis comme envoyé"""
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    await db.devis.update_one({"_id": devis_id}, {"$set": {"statut": StatutDevis.ENVOYE.value}})
    updated = await db.devis.find_one({"_id": devis_id})
    return Devis(**updated)

@api_router.post("/devis/{devis_id}/accepter", response_model=Devis)
async def accepter_devis(devis_id: str):
    """Marquer un devis comme accepté"""
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    await db.devis.update_one({"_id": devis_id}, {"$set": {"statut": StatutDevis.ACCEPTE.value}})
    updated = await db.devis.find_one({"_id": devis_id})
    return Devis(**updated)

@api_router.post("/devis/{devis_id}/refuser", response_model=Devis)
async def refuser_devis(devis_id: str):
    """Marquer un devis comme refusé"""
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    await db.devis.update_one({"_id": devis_id}, {"$set": {"statut": StatutDevis.REFUSE.value}})
    updated = await db.devis.find_one({"_id": devis_id})
    return Devis(**updated)

@api_router.post("/devis/{devis_id}/transformer", response_model=Facture)
async def transformer_devis_en_facture(devis_id: str):
    """Transformer un devis en facture"""
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    if devis["statut"] == "TRANSFORME":
        raise HTTPException(status_code=400, detail="Ce devis a déjà été transformé en facture")
    
    # Déterminer le type de transaction
    client = await db.clients.find_one({"_id": devis["client_id"]})
    type_transaction = TypeTransaction.B2B if client and client.get("type_client") == "B2B" else TypeTransaction.B2C
    
    # Créer la facture
    numero = await generer_numero_facture()
    
    facture_dict = {
        "_id": str(ObjectId()),
        "numero": numero,
        "devis_id": devis_id,
        "client_id": devis["client_id"],
        "date_facture": datetime.now().strftime("%Y-%m-%d"),
        "date_echeance": None,
        "statut": StatutFacture.BROUILLON.value,
        "mode_paiement": None,
        "total_ht": devis["total_ht"],
        "total_tva": devis["total_tva"],
        "total_ttc": devis["total_ttc"],
        "devise": "EUR",
        "type_transaction": type_transaction.value,
        "statut_e_reporting": StatutEReporting.A_FAIRE.value,
        "lignes": devis["lignes"],
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await db.factures.insert_one(facture_dict)
    
    # Marquer le devis comme transformé
    await db.devis.update_one({"_id": devis_id}, {"$set": {"statut": StatutDevis.TRANSFORME.value}})
    
    return Facture(**facture_dict)

@api_router.delete("/devis/{devis_id}")
async def delete_devis(devis_id: str):
    """Supprimer un devis"""
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    if devis["statut"] != "BROUILLON":
        raise HTTPException(status_code=400, detail="Seuls les devis en brouillon peuvent être supprimés")
    
    await db.devis.delete_one({"_id": devis_id})
    return {"message": "Devis supprimé"}

# ==================== FACTURES ====================

@api_router.post("/factures", response_model=Facture)
async def create_facture(facture: FactureCreate):
    """Créer une nouvelle facture"""
    # Vérifier le client
    client = await db.clients.find_one({"_id": facture.client_id})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    
    # Calculer les totaux
    lignes_calculees, total_ht, total_tva, total_ttc = calculer_totaux_lignes(facture.lignes)
    
    # Générer le numéro
    numero = await generer_numero_facture()
    
    facture_dict = {
        "_id": str(ObjectId()),
        "numero": numero,
        "devis_id": facture.devis_id,
        "client_id": facture.client_id,
        "date_facture": datetime.now().strftime("%Y-%m-%d"),
        "date_echeance": facture.date_echeance,
        "statut": StatutFacture.BROUILLON.value,
        "mode_paiement": facture.mode_paiement,
        "total_ht": total_ht,
        "total_tva": total_tva,
        "total_ttc": total_ttc,
        "devise": "EUR",
        "type_transaction": facture.type_transaction.value,
        "statut_e_reporting": StatutEReporting.A_FAIRE.value,
        "lignes": [l.model_dump() for l in lignes_calculees],
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await db.factures.insert_one(facture_dict)
    return Facture(**facture_dict)

@api_router.get("/factures", response_model=List[Facture])
async def get_factures(
    statut: Optional[StatutFacture] = None,
    client_id: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des factures"""
    query = {}
    if statut:
        query["statut"] = statut.value
    if client_id:
        query["client_id"] = client_id
    
    factures = await db.factures.find(query).sort("created_at", -1).limit(limit).to_list(limit)
    return [Facture(**f) for f in factures]

@api_router.get("/factures/{facture_id}", response_model=Facture)
async def get_facture(facture_id: str):
    """Récupérer une facture par son ID"""
    facture = await db.factures.find_one({"_id": facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    return Facture(**facture)

@api_router.put("/factures/{facture_id}", response_model=Facture)
async def update_facture(facture_id: str, facture: FactureCreate):
    """Mettre à jour une facture"""
    existing = await db.factures.find_one({"_id": facture_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    if existing["statut"] not in ["BROUILLON"]:
        raise HTTPException(status_code=400, detail="Seules les factures en brouillon peuvent être modifiées")
    
    # Recalculer les totaux
    lignes_calculees, total_ht, total_tva, total_ttc = calculer_totaux_lignes(facture.lignes)
    
    update_data = {
        "client_id": facture.client_id,
        "devis_id": facture.devis_id,
        "date_echeance": facture.date_echeance,
        "mode_paiement": facture.mode_paiement,
        "type_transaction": facture.type_transaction.value,
        "lignes": [l.model_dump() for l in lignes_calculees],
        "total_ht": total_ht,
        "total_tva": total_tva,
        "total_ttc": total_ttc,
        "updated_at": datetime.utcnow()
    }
    
    await db.factures.update_one({"_id": facture_id}, {"$set": update_data})
    updated = await db.factures.find_one({"_id": facture_id})
    return Facture(**updated)

@api_router.post("/factures/{facture_id}/emettre", response_model=Facture)
async def emettre_facture(facture_id: str):
    """Émettre une facture"""
    facture = await db.factures.find_one({"_id": facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    if facture["statut"] != "BROUILLON":
        raise HTTPException(status_code=400, detail="Seules les factures en brouillon peuvent être émises")
    
    await db.factures.update_one(
        {"_id": facture_id}, 
        {"$set": {"statut": StatutFacture.EMISE.value, "updated_at": datetime.utcnow()}}
    )
    updated = await db.factures.find_one({"_id": facture_id})
    return Facture(**updated)

@api_router.post("/factures/{facture_id}/annuler", response_model=Facture)
async def annuler_facture(facture_id: str):
    """Annuler une facture"""
    facture = await db.factures.find_one({"_id": facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    if facture["statut"] == "PAYEE":
        raise HTTPException(status_code=400, detail="Une facture payée ne peut pas être annulée")
    
    await db.factures.update_one(
        {"_id": facture_id}, 
        {"$set": {"statut": StatutFacture.ANNULEE.value, "updated_at": datetime.utcnow()}}
    )
    updated = await db.factures.find_one({"_id": facture_id})
    return Facture(**updated)

@api_router.delete("/factures/{facture_id}")
async def delete_facture(facture_id: str):
    """Supprimer une facture"""
    facture = await db.factures.find_one({"_id": facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    if facture["statut"] != "BROUILLON":
        raise HTTPException(status_code=400, detail="Seules les factures en brouillon peuvent être supprimées")
    
    await db.factures.delete_one({"_id": facture_id})
    return {"message": "Facture supprimée"}

# ==================== PAIEMENTS ====================

@api_router.post("/paiements", response_model=Paiement)
async def create_paiement(paiement: PaiementCreate):
    """Enregistrer un paiement"""
    # Vérifier la facture
    facture = await db.factures.find_one({"_id": paiement.facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    if facture["statut"] not in ["EMISE", "BROUILLON"]:
        raise HTTPException(status_code=400, detail="Cette facture ne peut pas recevoir de paiement")
    
    paiement_dict = paiement.model_dump()
    paiement_dict["_id"] = str(ObjectId())
    paiement_dict["created_at"] = datetime.utcnow()
    
    await db.paiements.insert_one(paiement_dict)
    
    # Calculer le total des paiements pour cette facture
    pipeline = [
        {"$match": {"facture_id": paiement.facture_id}},
        {"$group": {"_id": None, "total": {"$sum": "$montant"}}}
    ]
    total_paye = await db.paiements.aggregate(pipeline).to_list(1)
    total_paye = total_paye[0]["total"] if total_paye else 0
    
    # Si le total payé >= total TTC, marquer la facture comme payée
    if total_paye >= facture["total_ttc"]:
        await db.factures.update_one(
            {"_id": paiement.facture_id},
            {"$set": {"statut": StatutFacture.PAYEE.value, "updated_at": datetime.utcnow()}}
        )
    
    return Paiement(**paiement_dict)

@api_router.get("/paiements", response_model=List[Paiement])
async def get_paiements(
    facture_id: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des paiements"""
    query = {}
    if facture_id:
        query["facture_id"] = facture_id
    
    paiements = await db.paiements.find(query).sort("created_at", -1).limit(limit).to_list(limit)
    return [Paiement(**p) for p in paiements]

@api_router.get("/paiements/{paiement_id}", response_model=Paiement)
async def get_paiement(paiement_id: str):
    """Récupérer un paiement par son ID"""
    paiement = await db.paiements.find_one({"_id": paiement_id})
    if not paiement:
        raise HTTPException(status_code=404, detail="Paiement introuvable")
    return Paiement(**paiement)

@api_router.delete("/paiements/{paiement_id}")
async def delete_paiement(paiement_id: str):
    """Supprimer un paiement"""
    paiement = await db.paiements.find_one({"_id": paiement_id})
    if not paiement:
        raise HTTPException(status_code=404, detail="Paiement introuvable")
    
    await db.paiements.delete_one({"_id": paiement_id})
    
    # Recalculer le statut de la facture
    facture = await db.factures.find_one({"_id": paiement["facture_id"]})
    if facture and facture["statut"] == "PAYEE":
        pipeline = [
            {"$match": {"facture_id": paiement["facture_id"]}},
            {"$group": {"_id": None, "total": {"$sum": "$montant"}}}
        ]
        total_paye = await db.paiements.aggregate(pipeline).to_list(1)
        total_paye = total_paye[0]["total"] if total_paye else 0
        
        if total_paye < facture["total_ttc"]:
            await db.factures.update_one(
                {"_id": paiement["facture_id"]},
                {"$set": {"statut": StatutFacture.EMISE.value, "updated_at": datetime.utcnow()}}
            )
    
    return {"message": "Paiement supprimé"}

# ==================== E-REPORTING (MOCK) ====================

@api_router.post("/factures/{facture_id}/e-reporting")
async def envoyer_e_reporting(facture_id: str):
    """Envoyer l'e-reporting pour une facture (MOCK)"""
    facture = await db.factures.find_one({"_id": facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    # MOCK: Simuler l'envoi à la PDP
    identifiant = f"EREPORT-{datetime.now().strftime('%Y%m%d%H%M%S')}"
    
    await db.factures.update_one(
        {"_id": facture_id},
        {"$set": {
            "statut_e_reporting": StatutEReporting.ENVOYE.value,
            "identifiant_e_reporting": identifiant,
            "updated_at": datetime.utcnow()
        }}
    )
    
    return {
        "message": "e-reporting envoyé (MOCK)",
        "identifiant": identifiant,
        "statut": "ENVOYE"
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
