import axios from 'axios';
import { Client, Article, Devis, Facture, Paiement, DashboardStats, Ligne } from '../types';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'https://devis-track.preview.emergentagent.com';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Auth token management
let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};

export const getAuthToken = () => authToken;

// Auth API
export interface LoginData {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name?: string;
  entreprise_nom?: string;
}

export interface AuthUser {
  user_id: string;
  email: string;
  name?: string;
  picture?: string;
  entreprise_nom?: string;
  entreprise_siret?: string;
  entreprise_adresse?: string;
  entreprise_ville?: string;
  entreprise_code_postal?: string;
  entreprise_tva?: string;
  session_token?: string;
}

export const register = async (data: RegisterData): Promise<AuthUser> => {
  const response = await api.post('/auth/register', data);
  if (response.data.session_token) {
    setAuthToken(response.data.session_token);
  }
  return response.data;
};

export const login = async (data: LoginData): Promise<AuthUser> => {
  const response = await api.post('/auth/login', data);
  if (response.data.session_token) {
    setAuthToken(response.data.session_token);
  }
  return response.data;
};

export const exchangeSession = async (sessionId: string): Promise<AuthUser> => {
  const response = await api.post('/auth/session', { session_id: sessionId });
  if (response.data.session_token) {
    setAuthToken(response.data.session_token);
  }
  return response.data;
};

export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const response = await api.get('/auth/me');
    return response.data;
  } catch (error) {
    return null;
  }
};

export const updateEntreprise = async (data: Partial<AuthUser>): Promise<AuthUser> => {
  const response = await api.put('/auth/entreprise', data);
  return response.data;
};

export const logout = async (): Promise<void> => {
  try {
    await api.post('/auth/logout');
  } finally {
    setAuthToken(null);
  }
};

// Dashboard
export const getDashboardStats = async (): Promise<DashboardStats> => {
  const response = await api.get('/dashboard');
  return response.data;
};

// Clients
export const getClients = async (search?: string): Promise<Client[]> => {
  const params = search ? { search } : {};
  const response = await api.get('/clients', { params });
  return response.data;
};

export const getClient = async (id: string): Promise<Client> => {
  const response = await api.get(`/clients/${id}`);
  return response.data;
};

export const createClient = async (data: Omit<Client, '_id' | 'created_at'>): Promise<Client> => {
  const response = await api.post('/clients', data);
  return response.data;
};

export const updateClient = async (id: string, data: Omit<Client, '_id' | 'created_at'>): Promise<Client> => {
  const response = await api.put(`/clients/${id}`, data);
  return response.data;
};

export const deleteClient = async (id: string): Promise<void> => {
  await api.delete(`/clients/${id}`);
};

// Articles
export const getArticles = async (search?: string): Promise<Article[]> => {
  const params = search ? { search } : {};
  const response = await api.get('/articles', { params });
  return response.data;
};

export const getArticle = async (id: string): Promise<Article> => {
  const response = await api.get(`/articles/${id}`);
  return response.data;
};

export const createArticle = async (data: Omit<Article, '_id' | 'created_at'>): Promise<Article> => {
  const response = await api.post('/articles', data);
  return response.data;
};

export const updateArticle = async (id: string, data: Omit<Article, '_id' | 'created_at'>): Promise<Article> => {
  const response = await api.put(`/articles/${id}`, data);
  return response.data;
};

export const deleteArticle = async (id: string): Promise<void> => {
  await api.delete(`/articles/${id}`);
};

// Devis
export const getDevisList = async (statut?: string, client_id?: string): Promise<Devis[]> => {
  const params: any = {};
  if (statut) params.statut = statut;
  if (client_id) params.client_id = client_id;
  const response = await api.get('/devis', { params });
  return response.data;
};

export const getDevis = async (id: string): Promise<Devis> => {
  const response = await api.get(`/devis/${id}`);
  return response.data;
};

export const createDevis = async (data: { client_id: string; lignes: Ligne[]; date_validite?: string; conditions?: string }): Promise<Devis> => {
  const response = await api.post('/devis', data);
  return response.data;
};

export const updateDevis = async (id: string, data: { client_id: string; lignes: Ligne[]; date_validite?: string; conditions?: string }): Promise<Devis> => {
  const response = await api.put(`/devis/${id}`, data);
  return response.data;
};

export const envoyerDevis = async (id: string): Promise<Devis> => {
  const response = await api.post(`/devis/${id}/envoyer`);
  return response.data;
};

export const accepterDevis = async (id: string): Promise<Devis> => {
  const response = await api.post(`/devis/${id}/accepter`);
  return response.data;
};

export const refuserDevis = async (id: string): Promise<Devis> => {
  const response = await api.post(`/devis/${id}/refuser`);
  return response.data;
};

export const transformerDevis = async (id: string): Promise<Facture> => {
  const response = await api.post(`/devis/${id}/transformer`);
  return response.data;
};

export const deleteDevis = async (id: string): Promise<void> => {
  await api.delete(`/devis/${id}`);
};

export const downloadDevisPdf = (id: string): string => {
  return `${API_URL}/api/devis/${id}/pdf`;
};

// Factures
export const getFactures = async (statut?: string, client_id?: string): Promise<Facture[]> => {
  const params: any = {};
  if (statut) params.statut = statut;
  if (client_id) params.client_id = client_id;
  const response = await api.get('/factures', { params });
  return response.data;
};

export const getFacture = async (id: string): Promise<Facture> => {
  const response = await api.get(`/factures/${id}`);
  return response.data;
};

export const createFacture = async (data: { client_id: string; lignes: Ligne[]; type_transaction?: string; date_echeance?: string; mode_paiement?: string }): Promise<Facture> => {
  const response = await api.post('/factures', data);
  return response.data;
};

export const emettreFacture = async (id: string): Promise<Facture> => {
  const response = await api.post(`/factures/${id}/emettre`);
  return response.data;
};

export const annulerFacture = async (id: string): Promise<Facture> => {
  const response = await api.post(`/factures/${id}/annuler`);
  return response.data;
};

export const deleteFacture = async (id: string): Promise<void> => {
  await api.delete(`/factures/${id}`);
};

export const downloadFacturePdf = (id: string): string => {
  return `${API_URL}/api/factures/${id}/pdf`;
};

// Paiements
export const getPaiements = async (facture_id?: string): Promise<Paiement[]> => {
  const params = facture_id ? { facture_id } : {};
  const response = await api.get('/paiements', { params });
  return response.data;
};

export const createPaiement = async (data: Omit<Paiement, '_id' | 'created_at'>): Promise<Paiement> => {
  const response = await api.post('/paiements', data);
  return response.data;
};

export const deletePaiement = async (id: string): Promise<void> => {
  await api.delete(`/paiements/${id}`);
};

// E-Reporting
export const envoyerEReporting = async (factureId: string): Promise<any> => {
  const response = await api.post(`/factures/${factureId}/e-reporting`);
  return response.data;
};

export const getEReportingLogs = async (): Promise<any[]> => {
  const response = await api.get('/e-reporting/logs');
  return response.data;
};

// Export
export const getExportFecUrl = (dateDebut: string, dateFin: string): string => {
  return `${API_URL}/api/export/fec?date_debut=${dateDebut}&date_fin=${dateFin}`;
};

export const getExportCsvUrl = (type: string, dateDebut?: string, dateFin?: string): string => {
  let url = `${API_URL}/api/export/csv?type_export=${type}`;
  if (dateDebut) url += `&date_debut=${dateDebut}`;
  if (dateFin) url += `&date_fin=${dateFin}`;
  return url;
};
