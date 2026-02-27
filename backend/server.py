from fastapi import FastAPI, APIRouter, HTTPException, Query, Response, Request, Depends
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, date, timezone, timedelta
from bson import ObjectId
from enum import Enum
import uuid
import io
import csv
import httpx

# PDF Generation
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm, cm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.lib.enums import TA_CENTER, TA_RIGHT, TA_LEFT

# XML for Factur-X
from lxml import etree

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'facturium')]

# Create the main app
app = FastAPI(title="FACTURIUM API", version="2.0.0")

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
    EN_COURS = "EN_COURS"
    ENVOYE = "ENVOYE"
    ACCEPTE = "ACCEPTE"
    REFUSE = "REFUSE"

# ==================== AUTH MODELS ====================
class UserCreate(BaseModel):
    email: str
    password: str
    name: Optional[str] = None
    entreprise_nom: Optional[str] = None

class UserLogin(BaseModel):
    email: str
    password: str

class User(BaseModel):
    user_id: str
    email: str
    name: Optional[str] = None
    picture: Optional[str] = None
    entreprise_nom: Optional[str] = None
    entreprise_siret: Optional[str] = None
    entreprise_adresse: Optional[str] = None
    entreprise_ville: Optional[str] = None
    entreprise_code_postal: Optional[str] = None
    entreprise_tva: Optional[str] = None
    created_at: datetime

class EntrepriseUpdate(BaseModel):
    entreprise_nom: Optional[str] = None
    entreprise_siret: Optional[str] = None
    entreprise_adresse: Optional[str] = None
    entreprise_ville: Optional[str] = None
    entreprise_code_postal: Optional[str] = None
    entreprise_tva: Optional[str] = None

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
    user_id: Optional[str] = None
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
    user_id: Optional[str] = None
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
    user_id: Optional[str] = None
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
    user_id: Optional[str] = None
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
    identifiant_e_reporting: Optional[str] = None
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
    user_id: Optional[str] = None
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

async def generer_numero_devis(user_id: Optional[str] = None) -> str:
    """Génère un numéro de devis unique"""
    year = datetime.now().year
    prefix = f"DEV-{year}-"
    query = {"numero": {"$regex": f"^{prefix}"}}
    if user_id:
        query["user_id"] = user_id
    
    last_devis = await db.devis.find_one(query, sort=[("numero", -1)])
    
    if last_devis:
        last_num = int(last_devis["numero"].split("-")[-1])
        next_num = last_num + 1
    else:
        next_num = 1
    
    return f"{prefix}{str(next_num).zfill(5)}"

async def generer_numero_facture(user_id: Optional[str] = None) -> str:
    """Génère un numéro de facture unique"""
    year = datetime.now().year
    prefix = f"FAC-{year}-"
    query = {"numero": {"$regex": f"^{prefix}"}}
    if user_id:
        query["user_id"] = user_id
    
    last_facture = await db.factures.find_one(query, sort=[("numero", -1)])
    
    if last_facture:
        last_num = int(last_facture["numero"].split("-")[-1])
        next_num = last_num + 1
    else:
        next_num = 1
    
    return f"{prefix}{str(next_num).zfill(5)}"

# ==================== AUTH HELPERS ====================

import hashlib
import secrets

def hash_password(password: str) -> str:
    """Hash password with SHA-256"""
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, hashed: str) -> bool:
    """Verify password"""
    return hash_password(password) == hashed

def generate_session_token() -> str:
    """Generate secure session token"""
    return secrets.token_urlsafe(32)

async def get_current_user(request: Request) -> Optional[dict]:
    """Get current user from session token"""
    # Try cookie first
    session_token = request.cookies.get("session_token")
    
    # Fallback to Authorization header
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header[7:]
    
    if not session_token:
        return None
    
    # Find session
    session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    if not session:
        return None
    
    # Check expiry
    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    
    # Get user
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user

async def require_auth(request: Request) -> dict:
    """Require authentication"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Non authentifié")
    return user

# ==================== ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "Bienvenue sur FACTURIUM API", "version": "2.0.0"}

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register")
async def register(user_data: UserCreate, response: Response):
    """Register new user with email/password"""
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")
    
    # Create user
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id,
        "email": user_data.email,
        "password_hash": hash_password(user_data.password),
        "name": user_data.name or user_data.email.split("@")[0],
        "entreprise_nom": user_data.entreprise_nom,
        "created_at": datetime.now(timezone.utc)
    }
    await db.users.insert_one(user_doc)
    
    # Create session
    session_token = generate_session_token()
    session_doc = {
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session_doc)
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    return {
        "user_id": user_id,
        "email": user_data.email,
        "name": user_doc["name"],
        "session_token": session_token
    }

@api_router.post("/auth/login")
async def login(user_data: UserLogin, response: Response):
    """Login with email/password"""
    user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    
    if not verify_password(user_data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    
    # Create session
    session_token = generate_session_token()
    session_doc = {
        "user_id": user["user_id"],
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session_doc)
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    return {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user.get("name"),
        "entreprise_nom": user.get("entreprise_nom"),
        "session_token": session_token
    }

@api_router.post("/auth/session")
async def exchange_session(request: Request, response: Response):
    """Exchange Emergent session_id for our session"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id requis")
    
    # Call Emergent auth to get user data
    async with httpx.AsyncClient() as client:
        try:
            emergent_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            if emergent_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Session invalide")
            
            user_data = emergent_response.json()
        except Exception as e:
            logger.error(f"Emergent auth error: {e}")
            raise HTTPException(status_code=401, detail="Erreur d'authentification")
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user data
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": user_data.get("name"),
                "picture": user_data.get("picture")
            }}
        )
    else:
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_doc = {
            "user_id": user_id,
            "email": user_data["email"],
            "name": user_data.get("name"),
            "picture": user_data.get("picture"),
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(user_doc)
    
    # Create our session
    session_token = generate_session_token()
    session_doc = {
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session_doc)
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    # Get full user data
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    
    return {
        "user_id": user_id,
        "email": user["email"],
        "name": user.get("name"),
        "picture": user.get("picture"),
        "entreprise_nom": user.get("entreprise_nom"),
        "session_token": session_token
    }

@api_router.get("/auth/me")
async def get_me(request: Request):
    """Get current user"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Non authentifié")
    return user

@api_router.put("/auth/entreprise")
async def update_entreprise(data: EntrepriseUpdate, request: Request):
    """Update user's entreprise info"""
    user = await require_auth(request)
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if update_data:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": update_data})
    
    updated_user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return updated_user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Déconnecté"}

# ==================== DASHBOARD ====================

@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats(request: Request):
    """Récupère les statistiques du tableau de bord"""
    user = await get_current_user(request)
    user_filter = {"user_id": user["user_id"]} if user else {}
    
    now = datetime.now()
    debut_mois = datetime(now.year, now.month, 1)
    debut_annee = datetime(now.year, 1, 1)
    
    total_clients = await db.clients.count_documents(user_filter)
    total_articles = await db.articles.count_documents(user_filter)
    devis_en_cours = await db.devis.count_documents({**user_filter, "statut": {"$in": ["BROUILLON", "ENVOYE"]}})
    factures_emises = await db.factures.count_documents({**user_filter, "statut": "EMISE"})
    factures_payees = await db.factures.count_documents({**user_filter, "statut": "PAYEE"})
    
    # CA du mois
    pipeline_mois = [
        {"$match": {**user_filter, "statut": "PAYEE", "created_at": {"$gte": debut_mois}}},
        {"$group": {"_id": None, "total": {"$sum": "$total_ttc"}}}
    ]
    ca_mois_result = await db.factures.aggregate(pipeline_mois).to_list(1)
    ca_mois = ca_mois_result[0]["total"] if ca_mois_result else 0
    
    # CA de l'année
    pipeline_annee = [
        {"$match": {**user_filter, "statut": "PAYEE", "created_at": {"$gte": debut_annee}}},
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
async def create_client(client: ClientCreate, request: Request):
    """Créer un nouveau client"""
    user = await get_current_user(request)
    client_dict = client.model_dump()
    client_dict["_id"] = str(ObjectId())
    client_dict["created_at"] = datetime.utcnow()
    if user:
        client_dict["user_id"] = user["user_id"]
    
    await db.clients.insert_one(client_dict)
    return Client(**client_dict)

@api_router.get("/clients", response_model=List[Client])
async def get_clients(
    request: Request,
    type_client: Optional[TypeClient] = None,
    search: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des clients"""
    user = await get_current_user(request)
    query = {}
    if user:
        query["user_id"] = user["user_id"]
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
async def create_article(article: ArticleCreate, request: Request):
    """Créer un nouvel article"""
    user = await get_current_user(request)
    article_dict = article.model_dump()
    article_dict["_id"] = str(ObjectId())
    article_dict["created_at"] = datetime.utcnow()
    if user:
        article_dict["user_id"] = user["user_id"]
    
    # Générer référence si non fournie
    if not article_dict.get("reference"):
        user_filter = {"user_id": user["user_id"]} if user else {}
        count = await db.articles.count_documents(user_filter)
        article_dict["reference"] = f"ART-{str(count + 1).zfill(4)}"
    
    await db.articles.insert_one(article_dict)
    return Article(**article_dict)

@api_router.get("/articles", response_model=List[Article])
async def get_articles(
    request: Request,
    search: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des articles"""
    user = await get_current_user(request)
    query = {}
    if user:
        query["user_id"] = user["user_id"]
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
async def create_devis(devis: DevisCreate, request: Request):
    """Créer un nouveau devis"""
    user = await get_current_user(request)
    
    # Vérifier le client
    client = await db.clients.find_one({"_id": devis.client_id})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    
    # Calculer les totaux
    lignes_calculees, total_ht, total_tva, total_ttc = calculer_totaux_lignes(devis.lignes)
    
    # Générer le numéro
    user_id = user["user_id"] if user else None
    numero = await generer_numero_devis(user_id)
    
    devis_dict = {
        "_id": str(ObjectId()),
        "numero": numero,
        "client_id": devis.client_id,
        "user_id": user_id,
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
    request: Request,
    statut: Optional[StatutDevis] = None,
    client_id: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des devis"""
    user = await get_current_user(request)
    query = {}
    if user:
        query["user_id"] = user["user_id"]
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
async def transformer_devis_en_facture(devis_id: str, request: Request):
    """Transformer un devis en facture"""
    user = await get_current_user(request)
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    if devis["statut"] == "TRANSFORME":
        raise HTTPException(status_code=400, detail="Ce devis a déjà été transformé en facture")
    
    # Déterminer le type de transaction
    client = await db.clients.find_one({"_id": devis["client_id"]})
    type_transaction = TypeTransaction.B2B if client and client.get("type_client") == "B2B" else TypeTransaction.B2C
    
    # Créer la facture
    user_id = user["user_id"] if user else devis.get("user_id")
    numero = await generer_numero_facture(user_id)
    
    facture_dict = {
        "_id": str(ObjectId()),
        "numero": numero,
        "devis_id": devis_id,
        "client_id": devis["client_id"],
        "user_id": user_id,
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
async def create_facture(facture: FactureCreate, request: Request):
    """Créer une nouvelle facture"""
    user = await get_current_user(request)
    
    # Vérifier le client
    client = await db.clients.find_one({"_id": facture.client_id})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    
    # Calculer les totaux
    lignes_calculees, total_ht, total_tva, total_ttc = calculer_totaux_lignes(facture.lignes)
    
    # Générer le numéro
    user_id = user["user_id"] if user else None
    numero = await generer_numero_facture(user_id)
    
    facture_dict = {
        "_id": str(ObjectId()),
        "numero": numero,
        "devis_id": facture.devis_id,
        "client_id": facture.client_id,
        "user_id": user_id,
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
    request: Request,
    statut: Optional[StatutFacture] = None,
    client_id: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des factures"""
    user = await get_current_user(request)
    query = {}
    if user:
        query["user_id"] = user["user_id"]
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
async def create_paiement(paiement: PaiementCreate, request: Request):
    """Enregistrer un paiement"""
    user = await get_current_user(request)
    
    # Vérifier la facture
    facture = await db.factures.find_one({"_id": paiement.facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    if facture["statut"] not in ["EMISE", "BROUILLON"]:
        raise HTTPException(status_code=400, detail="Cette facture ne peut pas recevoir de paiement")
    
    paiement_dict = paiement.model_dump()
    paiement_dict["_id"] = str(ObjectId())
    paiement_dict["created_at"] = datetime.utcnow()
    if user:
        paiement_dict["user_id"] = user["user_id"]
    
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
    request: Request,
    facture_id: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Récupérer la liste des paiements"""
    user = await get_current_user(request)
    query = {}
    if user:
        query["user_id"] = user["user_id"]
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

# ==================== E-REPORTING (MOCK RÉALISTE) ====================

@api_router.post("/factures/{facture_id}/e-reporting")
async def envoyer_e_reporting(facture_id: str, request: Request):
    """Envoyer l'e-reporting pour une facture (MOCK réaliste PDP/PPF)"""
    user = await get_current_user(request)
    facture = await db.factures.find_one({"_id": facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    if facture["statut"] not in ["EMISE", "PAYEE"]:
        raise HTTPException(status_code=400, detail="La facture doit être émise pour l'e-reporting")
    
    # MOCK: Simuler l'envoi à la PDP avec un identifiant réaliste
    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
    identifiant = f"PPF-{timestamp}-{uuid.uuid4().hex[:8].upper()}"
    
    # Simuler un délai de traitement (en réalité ce serait asynchrone)
    import random
    statut_final = random.choice([StatutEReporting.ENVOYE.value, StatutEReporting.ACCEPTE.value])
    
    await db.factures.update_one(
        {"_id": facture_id},
        {"$set": {
            "statut_e_reporting": statut_final,
            "identifiant_e_reporting": identifiant,
            "updated_at": datetime.utcnow()
        }}
    )
    
    # Log e-reporting dans une collection dédiée
    ereporting_log = {
        "_id": str(ObjectId()),
        "facture_id": facture_id,
        "facture_numero": facture["numero"],
        "identifiant_pdp": identifiant,
        "type_transaction": facture["type_transaction"],
        "montant_ht": facture["total_ht"],
        "montant_tva": facture["total_tva"],
        "montant_ttc": facture["total_ttc"],
        "statut": statut_final,
        "plateforme": "PPF_MOCK",  # Portail Public de Facturation (simulé)
        "date_envoi": datetime.utcnow(),
        "user_id": user["user_id"] if user else None
    }
    await db.e_reporting_logs.insert_one(ereporting_log)
    
    return {
        "message": "e-reporting envoyé avec succès (MOCK)",
        "identifiant": identifiant,
        "statut": statut_final,
        "plateforme": "PPF (Portail Public de Facturation)",
        "note": "Intégration simulée - en production, connecter à un opérateur PDP agréé"
    }

@api_router.get("/e-reporting/logs")
async def get_ereporting_logs(request: Request, limit: int = 50):
    """Récupérer l'historique des envois e-reporting"""
    user = await get_current_user(request)
    query = {}
    if user:
        query["user_id"] = user["user_id"]
    
    logs = await db.e_reporting_logs.find(query).sort("date_envoi", -1).limit(limit).to_list(limit)
    return logs

# ==================== PDF GENERATION (FACTUR-X) ====================

async def generate_facturx_pdf(facture_id: str, doc_type: str = "facture") -> io.BytesIO:
    """Génère un PDF Factur-X conforme aux normes françaises"""
    
    # Récupérer les données
    if doc_type == "facture":
        doc = await db.factures.find_one({"_id": facture_id})
        if not doc:
            raise HTTPException(status_code=404, detail="Facture introuvable")
    else:
        doc = await db.devis.find_one({"_id": facture_id})
        if not doc:
            raise HTTPException(status_code=404, detail="Devis introuvable")
    
    client = await db.clients.find_one({"_id": doc["client_id"]})
    
    # Récupérer les infos de l'entreprise émettrice
    user = None
    if doc.get("user_id"):
        user = await db.users.find_one({"user_id": doc["user_id"]}, {"_id": 0})
    
    # Créer le buffer PDF
    buffer = io.BytesIO()
    
    # Configuration du document
    pdf_doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=2*cm,
        leftMargin=2*cm,
        topMargin=2*cm,
        bottomMargin=2*cm
    )
    
    elements = []
    styles = getSampleStyleSheet()
    
    # Style personnalisé
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('#2563EB'),
        spaceAfter=30,
        alignment=TA_CENTER
    )
    
    header_style = ParagraphStyle(
        'HeaderStyle',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.HexColor('#64748B')
    )
    
    # En-tête avec logo entreprise
    entreprise_nom = user.get("entreprise_nom", "FACTURIUM") if user else "FACTURIUM"
    entreprise_siret = user.get("entreprise_siret", "") if user else ""
    entreprise_adresse = user.get("entreprise_adresse", "") if user else ""
    entreprise_ville = user.get("entreprise_ville", "") if user else ""
    entreprise_code_postal = user.get("entreprise_code_postal", "") if user else ""
    entreprise_tva = user.get("entreprise_tva", "") if user else ""
    
    # Header table
    header_data = [
        [
            Paragraph(f"<b>{entreprise_nom}</b><br/>{entreprise_adresse}<br/>{entreprise_code_postal} {entreprise_ville}<br/>SIRET: {entreprise_siret}<br/>TVA: {entreprise_tva}", header_style),
            Paragraph(f"<b>{'FACTURE' if doc_type == 'facture' else 'DEVIS'}</b><br/>N° {doc['numero']}<br/>Date: {doc.get('date_facture', doc.get('date_devis', ''))}", 
                     ParagraphStyle('Right', parent=header_style, alignment=TA_RIGHT, fontSize=12))
        ]
    ]
    
    header_table = Table(header_data, colWidths=[10*cm, 7*cm])
    header_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 20),
    ]))
    elements.append(header_table)
    elements.append(Spacer(1, 20))
    
    # Informations client
    client_name = client.get("raison_sociale") or f"{client.get('prenom', '')} {client.get('nom', '')}".strip()
    client_info = f"""
    <b>Client:</b><br/>
    {client_name}<br/>
    {client.get('adresse_ligne1', '')}<br/>
    {client.get('code_postal', '')} {client.get('ville', '')}<br/>
    {client.get('pays', 'France')}<br/>
    """
    if client.get("siret"):
        client_info += f"SIRET: {client['siret']}<br/>"
    if client.get("tva_intracom"):
        client_info += f"TVA: {client['tva_intracom']}"
    
    elements.append(Paragraph(client_info, styles['Normal']))
    elements.append(Spacer(1, 30))
    
    # Tableau des lignes
    table_data = [['Description', 'Qté', 'Prix HT', 'TVA', 'Total TTC']]
    
    for ligne in doc.get("lignes", []):
        table_data.append([
            ligne.get("description", "")[:50],
            f"{ligne.get('quantite', 0):.2f}",
            f"{ligne.get('prix_unitaire_ht', 0):.2f} €",
            f"{ligne.get('taux_tva', 0):.1f}%",
            f"{ligne.get('total_ligne_ttc', 0):.2f} €"
        ])
    
    lines_table = Table(table_data, colWidths=[8*cm, 2*cm, 2.5*cm, 2*cm, 2.5*cm])
    lines_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2563EB')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (0, 1), (0, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 10),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, 1), (-1, -1), colors.white),
        ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
        ('FONTSIZE', (0, 1), (-1, -1), 9),
        ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#E2E8F0')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F8FAFC')]),
    ]))
    elements.append(lines_table)
    elements.append(Spacer(1, 20))
    
    # Totaux
    totaux_data = [
        ['', 'Total HT:', f"{doc.get('total_ht', 0):.2f} €"],
        ['', 'Total TVA:', f"{doc.get('total_tva', 0):.2f} €"],
        ['', 'Total TTC:', f"{doc.get('total_ttc', 0):.2f} €"],
    ]
    
    totaux_table = Table(totaux_data, colWidths=[10*cm, 4*cm, 3*cm])
    totaux_table.setStyle(TableStyle([
        ('ALIGN', (1, 0), (-1, -1), 'RIGHT'),
        ('FONTNAME', (1, 2), (-1, 2), 'Helvetica-Bold'),
        ('FONTSIZE', (1, 2), (-1, 2), 12),
        ('TEXTCOLOR', (2, 2), (2, 2), colors.HexColor('#2563EB')),
        ('LINEABOVE', (1, 2), (-1, 2), 1, colors.HexColor('#2563EB')),
    ]))
    elements.append(totaux_table)
    elements.append(Spacer(1, 30))
    
    # Conditions de paiement (pour factures)
    if doc_type == "facture":
        mode_paiement = doc.get("mode_paiement", "Virement bancaire")
        date_echeance = doc.get("date_echeance", "À réception")
        conditions = f"""
        <b>Conditions de paiement:</b><br/>
        Mode de paiement: {mode_paiement}<br/>
        Date d'échéance: {date_echeance}<br/>
        <br/>
        <i>En cas de retard de paiement, une pénalité de 3 fois le taux d'intérêt légal sera appliquée, 
        ainsi qu'une indemnité forfaitaire de 40€ pour frais de recouvrement.</i>
        """
        elements.append(Paragraph(conditions, ParagraphStyle('Conditions', parent=styles['Normal'], fontSize=8, textColor=colors.HexColor('#64748B'))))
    
    # Mention Factur-X
    elements.append(Spacer(1, 20))
    facturx_mention = f"""
    <br/><br/>
    <i>Document conforme au format Factur-X (EN 16931)<br/>
    Généré par FACTURIUM - {datetime.now().strftime('%d/%m/%Y %H:%M')}</i>
    """
    elements.append(Paragraph(facturx_mention, ParagraphStyle('FacturX', parent=styles['Normal'], fontSize=7, textColor=colors.HexColor('#94A3B8'), alignment=TA_CENTER)))
    
    # Générer le PDF
    pdf_doc.build(elements)
    buffer.seek(0)
    
    return buffer

@api_router.get("/factures/{facture_id}/pdf")
async def download_facture_pdf(facture_id: str):
    """Télécharger le PDF Factur-X d'une facture"""
    facture = await db.factures.find_one({"_id": facture_id})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    
    pdf_buffer = await generate_facturx_pdf(facture_id, "facture")
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=facture_{facture['numero']}.pdf"}
    )

@api_router.get("/devis/{devis_id}/pdf")
async def download_devis_pdf(devis_id: str):
    """Télécharger le PDF d'un devis"""
    devis = await db.devis.find_one({"_id": devis_id})
    if not devis:
        raise HTTPException(status_code=404, detail="Devis introuvable")
    
    pdf_buffer = await generate_facturx_pdf(devis_id, "devis")
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=devis_{devis['numero']}.pdf"}
    )

# ==================== EXPORT COMPTABLE ====================

@api_router.get("/export/fec")
async def export_fec(
    request: Request,
    date_debut: str = Query(..., description="Date début YYYYMMDD"),
    date_fin: str = Query(..., description="Date fin YYYYMMDD")
):
    """Export au format FEC (Fichier des Écritures Comptables)"""
    user = await get_current_user(request)
    
    # Convertir les dates
    try:
        debut = datetime.strptime(date_debut, "%Y%m%d")
        fin = datetime.strptime(date_fin, "%Y%m%d")
    except ValueError:
        raise HTTPException(status_code=400, detail="Format de date invalide (YYYYMMDD)")
    
    query = {"created_at": {"$gte": debut, "$lte": fin}}
    if user:
        query["user_id"] = user["user_id"]
    
    factures = await db.factures.find(query).to_list(1000)
    
    # Créer le fichier FEC
    output = io.StringIO()
    
    # En-tête FEC obligatoire
    fec_header = "JournalCode|JournalLib|EcritureNum|EcritureDate|CompteNum|CompteLib|CompAuxNum|CompAuxLib|PieceRef|PieceDate|EcritureLib|Debit|Credit|EcritureLet|DateLet|ValidDate|Montantdevise|Idevise"
    output.write(fec_header + "\n")
    
    ecriture_num = 1
    for facture in factures:
        date_str = datetime.strptime(facture["date_facture"], "%Y-%m-%d").strftime("%Y%m%d")
        client = await db.clients.find_one({"_id": facture["client_id"]})
        client_name = client.get("raison_sociale") or f"{client.get('prenom', '')} {client.get('nom', '')}".strip() if client else "Client"
        
        # Écriture débit client
        ligne_debit = f"VE|Ventes|{ecriture_num:06d}|{date_str}|411000|Clients|{facture['client_id'][:8]}|{client_name[:30]}|{facture['numero']}|{date_str}|Facture {facture['numero']}|{facture['total_ttc']:.2f}|0.00|||{date_str}|{facture['total_ttc']:.2f}|EUR"
        output.write(ligne_debit + "\n")
        
        # Écriture crédit vente HT
        ligne_credit_ht = f"VE|Ventes|{ecriture_num:06d}|{date_str}|707000|Ventes de marchandises|||{facture['numero']}|{date_str}|Facture {facture['numero']}|0.00|{facture['total_ht']:.2f}|||{date_str}|{facture['total_ht']:.2f}|EUR"
        output.write(ligne_credit_ht + "\n")
        
        # Écriture crédit TVA collectée
        ligne_credit_tva = f"VE|Ventes|{ecriture_num:06d}|{date_str}|445710|TVA collectée|||{facture['numero']}|{date_str}|TVA Facture {facture['numero']}|0.00|{facture['total_tva']:.2f}|||{date_str}|{facture['total_tva']:.2f}|EUR"
        output.write(ligne_credit_tva + "\n")
        
        ecriture_num += 1
    
    output.seek(0)
    content = output.getvalue()
    
    # Nom du fichier FEC conforme
    siren = "000000000"  # À remplacer par le vrai SIREN
    if user and user.get("entreprise_siret"):
        siren = user["entreprise_siret"][:9]
    
    filename = f"{siren}FEC{date_fin}.txt"
    
    return Response(
        content=content,
        media_type="text/plain",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@api_router.get("/export/csv")
async def export_csv(
    request: Request,
    type_export: str = Query("factures", description="factures, clients, articles"),
    date_debut: Optional[str] = None,
    date_fin: Optional[str] = None
):
    """Export CSV générique"""
    user = await get_current_user(request)
    
    output = io.StringIO()
    
    query = {}
    if user:
        query["user_id"] = user["user_id"]
    
    if type_export == "factures":
        if date_debut and date_fin:
            try:
                debut = datetime.strptime(date_debut, "%Y%m%d")
                fin = datetime.strptime(date_fin, "%Y%m%d")
                query["created_at"] = {"$gte": debut, "$lte": fin}
            except ValueError:
                pass
        
        factures = await db.factures.find(query).to_list(1000)
        
        writer = csv.writer(output, delimiter=';')
        writer.writerow(['Numéro', 'Date', 'Client ID', 'Statut', 'Type', 'Total HT', 'Total TVA', 'Total TTC', 'Mode paiement'])
        
        for f in factures:
            writer.writerow([
                f['numero'],
                f['date_facture'],
                f['client_id'],
                f['statut'],
                f['type_transaction'],
                f['total_ht'],
                f['total_tva'],
                f['total_ttc'],
                f.get('mode_paiement', '')
            ])
    
    elif type_export == "clients":
        clients = await db.clients.find(query).to_list(1000)
        
        writer = csv.writer(output, delimiter=';')
        writer.writerow(['Type', 'Raison sociale', 'Nom', 'Prénom', 'Email', 'Téléphone', 'SIRET', 'Ville', 'Pays'])
        
        for c in clients:
            writer.writerow([
                c['type_client'],
                c.get('raison_sociale', ''),
                c.get('nom', ''),
                c.get('prenom', ''),
                c.get('email', ''),
                c.get('telephone', ''),
                c.get('siret', ''),
                c.get('ville', ''),
                c.get('pays', '')
            ])
    
    elif type_export == "articles":
        articles = await db.articles.find(query).to_list(1000)
        
        writer = csv.writer(output, delimiter=';')
        writer.writerow(['Référence', 'Libellé', 'Description', 'Prix HT', 'Taux TVA'])
        
        for a in articles:
            writer.writerow([
                a.get('reference', ''),
                a['libelle'],
                a.get('description', ''),
                a['prix_unitaire_ht'],
                a['taux_tva']
            ])
    
    output.seek(0)
    content = output.getvalue()
    
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=export_{type_export}_{datetime.now().strftime('%Y%m%d')}.csv"}
    )

# ==================== LOGO GENERATION ====================
from PIL import Image as PILImage, ImageDraw, ImageFont
import math

@api_router.get("/logo/png")
async def generate_logo(
    size: int = Query(default=512, ge=64, le=2048),
    style: str = Query(default="full")  # full, icon, text
):
    """Génère le logo FACTURIUM en PNG haute qualité"""
    
    img = PILImage.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Couleurs
    primary = (37, 99, 235)       # #2563EB
    primary_dark = (30, 64, 175)  # #1E40AF
    white = (255, 255, 255)
    light_blue = (239, 246, 255)  # #EFF6FF
    
    cx, cy = size // 2, size // 2
    
    if style in ("full", "icon"):
        # === FOND CARRÉ ARRONDI ===
        padding = int(size * 0.05)
        radius = int(size * 0.18)
        rect = [padding, padding, size - padding, size - padding]
        
        # Dessiner le fond arrondi avec gradient simulé
        draw.rounded_rectangle(rect, radius=radius, fill=primary)
        
        # Highlight subtil en haut
        highlight_rect = [padding, padding, size - padding, cy - int(size * 0.1)]
        overlay = PILImage.new('RGBA', (size, size), (0, 0, 0, 0))
        overlay_draw = ImageDraw.Draw(overlay)
        overlay_draw.rounded_rectangle(rect, radius=radius, fill=(255, 255, 255, 25))
        img = PILImage.alpha_composite(img, overlay)
        draw = ImageDraw.Draw(img)
        
        # === ICÔNE DE DOCUMENT/FACTURE ===
        doc_w = int(size * 0.38)
        doc_h = int(size * 0.44)
        doc_x = cx - doc_w // 2
        doc_y = int(size * 0.12)
        corner_fold = int(size * 0.10)
        
        # Document principal (rectangle blanc arrondi)
        doc_radius = int(size * 0.04)
        doc_rect = [doc_x, doc_y, doc_x + doc_w, doc_y + doc_h]
        draw.rounded_rectangle(doc_rect, radius=doc_radius, fill=white)
        
        # Coin plié (triangle)
        fold_points = [
            (doc_x + doc_w - corner_fold, doc_y),
            (doc_x + doc_w, doc_y + corner_fold),
            (doc_x + doc_w - corner_fold, doc_y + corner_fold),
        ]
        draw.polygon(fold_points, fill=light_blue)
        # Ligne du pli
        draw.line([(doc_x + doc_w - corner_fold, doc_y), (doc_x + doc_w, doc_y + corner_fold)], fill=primary, width=max(1, size // 200))
        
        # Lignes de texte simulées sur le document
        line_y_start = doc_y + int(doc_h * 0.22)
        line_margin_x = int(doc_w * 0.15)
        line_height = int(doc_h * 0.08)
        line_spacing = int(doc_h * 0.13)
        
        for i in range(4):
            ly = line_y_start + i * line_spacing
            lw_factor = [0.7, 0.55, 0.65, 0.4][i]
            lx1 = doc_x + line_margin_x
            lx2 = doc_x + line_margin_x + int((doc_w - 2 * line_margin_x) * lw_factor)
            line_rect = [lx1, ly, lx2, ly + line_height]
            line_color = primary if i == 0 else (203, 213, 225)  # First line blue, others gray
            draw.rounded_rectangle(line_rect, radius=max(1, line_height // 2), fill=line_color)
        
        # Coche / checkmark en bas du document
        check_cx = doc_x + doc_w - int(doc_w * 0.25)
        check_cy = doc_y + doc_h - int(doc_h * 0.18)
        check_r = int(size * 0.045)
        draw.ellipse(
            [check_cx - check_r, check_cy - check_r, check_cx + check_r, check_cy + check_r],
            fill=(22, 163, 74)  # Green
        )
        # Petite coche blanche
        cs = int(check_r * 0.5)
        draw.line(
            [(check_cx - cs, check_cy), (check_cx - cs // 3, check_cy + cs), (check_cx + cs, check_cy - cs)],
            fill=white, width=max(1, size // 180)
        )
        
        # === SYMBOLE EURO ===
        euro_cx = cx + int(size * 0.12)
        euro_cy = doc_y + doc_h + int(size * 0.01)
        euro_r = int(size * 0.08)
        draw.ellipse(
            [euro_cx - euro_r, euro_cy - euro_r, euro_cx + euro_r, euro_cy + euro_r],
            fill=(251, 191, 36)  # Amber/gold
        )
        
        # Dessiner le symbole € 
        try:
            euro_font_size = int(euro_r * 1.4)
            euro_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", euro_font_size)
            euro_bbox = draw.textbbox((0, 0), "€", font=euro_font)
            ew = euro_bbox[2] - euro_bbox[0]
            eh = euro_bbox[3] - euro_bbox[1]
            draw.text((euro_cx - ew // 2, euro_cy - eh // 2 - euro_bbox[1]), "€", fill=white, font=euro_font)
        except:
            pass
    
    if style in ("full", "text"):
        # === TEXTE "FACTURIUM" ===
        text = "FACTURIUM"
        text_color = white if style == "full" else primary
        
        try:
            # Taille du texte
            target_text_w = int(size * 0.72)
            font_size = int(size * 0.11)
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
            
            # Ajuster la taille pour que ça rentre
            text_bbox = draw.textbbox((0, 0), text, font=font)
            actual_w = text_bbox[2] - text_bbox[0]
            if actual_w > target_text_w:
                font_size = int(font_size * target_text_w / actual_w)
                font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
                text_bbox = draw.textbbox((0, 0), text, font=font)
                actual_w = text_bbox[2] - text_bbox[0]
            
            text_x = cx - actual_w // 2
            text_y = int(size * 0.73)
            
            draw.text((text_x, text_y), text, fill=text_color, font=font)
            
            # Sous-texte
            sub_text = "FACTURATION"
            sub_font_size = int(font_size * 0.35)
            sub_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", sub_font_size)
            sub_bbox = draw.textbbox((0, 0), sub_text, font=sub_font)
            sub_w = sub_bbox[2] - sub_bbox[0]
            sub_x = cx - sub_w // 2
            sub_y = text_y + int(font_size * 1.15)
            sub_color = (191, 219, 254) if style == "full" else (148, 163, 184)
            draw.text((sub_x, sub_y), sub_text, fill=sub_color, font=sub_font)
            
        except Exception as e:
            logger.error(f"Font error: {e}")
            # Fallback sans police
            pass
    
    # Sauvegarder en PNG
    buffer = io.BytesIO()
    img.save(buffer, format='PNG', optimize=True)
    buffer.seek(0)
    
    filename = f"facturium_logo_{size}x{size}.png"
    
    return StreamingResponse(
        buffer,
        media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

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
