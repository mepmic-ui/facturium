// Types pour FACTURIUM

export type TypeClient = 'B2B' | 'B2C';

export type StatutDevis = 'BROUILLON' | 'ENVOYE' | 'ACCEPTE' | 'REFUSE' | 'TRANSFORME';

export type StatutFacture = 'BROUILLON' | 'EMISE' | 'PAYEE' | 'ANNULEE';

export type TypeTransaction = 'B2B' | 'B2C' | 'EXPORT';

export type StatutEReporting = 'A_FAIRE' | 'ENVOYE' | 'ACCEPTE' | 'REFUSE';

export interface Client {
  _id: string;
  type_client: TypeClient;
  raison_sociale?: string;
  nom?: string;
  prenom?: string;
  siret?: string;
  tva_intracom?: string;
  adresse_ligne1?: string;
  adresse_ligne2?: string;
  code_postal?: string;
  ville?: string;
  pays: string;
  email?: string;
  telephone?: string;
  created_at: string;
}

export interface Article {
  _id: string;
  reference?: string;
  libelle: string;
  description?: string;
  prix_unitaire_ht: number;
  taux_tva: number;
  created_at: string;
}

export interface Ligne {
  article_id?: string;
  description?: string;
  quantite: number;
  prix_unitaire_ht: number;
  taux_tva: number;
  total_ligne_ht?: number;
  total_ligne_tva?: number;
  total_ligne_ttc?: number;
}

export interface Devis {
  _id: string;
  numero: string;
  client_id: string;
  date_devis: string;
  date_validite?: string;
  statut: StatutDevis;
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  conditions?: string;
  lignes: Ligne[];
  created_at: string;
}

export interface Facture {
  _id: string;
  numero: string;
  devis_id?: string;
  client_id: string;
  date_facture: string;
  date_echeance?: string;
  statut: StatutFacture;
  mode_paiement?: string;
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  devise: string;
  type_transaction: TypeTransaction;
  statut_e_reporting: StatutEReporting;
  lignes: Ligne[];
  created_at: string;
  updated_at: string;
}

export interface Paiement {
  _id: string;
  facture_id: string;
  date_paiement: string;
  montant: number;
  mode_paiement?: string;
  reference_externe?: string;
  created_at: string;
}

export interface DashboardStats {
  total_clients: number;
  total_articles: number;
  devis_en_cours: number;
  factures_emises: number;
  factures_payees: number;
  ca_mois: number;
  ca_annee: number;
}
