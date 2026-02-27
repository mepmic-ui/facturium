#!/usr/bin/env python3
"""
FACTURIUM Backend API Tests (Fixed version)
Tests all the key endpoints for the French invoicing application
"""
import requests
import json
import sys
from datetime import datetime, timedelta

# Configuration
BASE_URL = "https://facturium-mobile.preview.emergentagent.com"
API_BASE = f"{BASE_URL}/api"

class FacturiumAPITester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        self.created_clients = []
        self.created_articles = []
        self.created_devis = []
        self.created_factures = []
        self.created_paiements = []
        
    def get_id_from_response(self, data):
        """Get ID from response, handling both 'id' and '_id' fields"""
        return data.get("id") or data.get("_id")
        
    def log_result(self, test_name: str, success: bool, details: str = "", response_data=None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")
        if not success and response_data:
            print(f"   Response: {response_data}")
        print()

    def test_dashboard(self):
        """Test dashboard endpoint"""
        try:
            response = self.session.get(f"{API_BASE}/dashboard")
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ['total_clients', 'total_articles', 'devis_en_cours', 
                                 'factures_emises', 'factures_payees', 'ca_mois', 'ca_annee']
                
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_result("Dashboard Stats", False, 
                                  f"Missing fields: {missing_fields}", data)
                else:
                    self.log_result("Dashboard Stats", True, 
                                  f"All stats fields present: {data}")
            else:
                self.log_result("Dashboard Stats", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Dashboard Stats", False, f"Exception: {str(e)}")

    def test_create_b2b_client(self):
        """Test creating B2B client"""
        try:
            client_data = {
                "type_client": "B2B",
                "raison_sociale": "ACME Solutions SAS",
                "siret": "12345678901234",
                "email": "contact@acme-solutions.fr",
                "ville": "Paris",
                "adresse_ligne1": "123 Rue de la Paix",
                "code_postal": "75001",
                "telephone": "01.23.45.67.89"
            }
            
            response = self.session.post(f"{API_BASE}/clients", json=client_data)
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify required fields
                if data.get("type_client") == "B2B" and data.get("raison_sociale") == "ACME Solutions SAS":
                    client_id = self.get_id_from_response(data)
                    if client_id:
                        self.created_clients.append(client_id)
                        self.log_result("Create B2B Client", True, 
                                      f"Client created with ID: {client_id}")
                    else:
                        self.log_result("Create B2B Client", False, 
                                      "Client created but no ID returned", data)
                else:
                    self.log_result("Create B2B Client", False, 
                                  "Client data validation failed", data)
            else:
                self.log_result("Create B2B Client", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Create B2B Client", False, f"Exception: {str(e)}")

    def test_create_b2c_client(self):
        """Test creating B2C client"""
        try:
            client_data = {
                "type_client": "B2C",
                "nom": "Martin",
                "prenom": "Jean-Pierre",
                "email": "jean-pierre.martin@email.fr",
                "adresse_ligne1": "456 Avenue des Champs",
                "ville": "Lyon",
                "code_postal": "69000",
                "telephone": "04.56.78.90.12"
            }
            
            response = self.session.post(f"{API_BASE}/clients", json=client_data)
            
            if response.status_code == 200:
                data = response.json()
                
                if data.get("type_client") == "B2C" and data.get("nom") == "Martin":
                    client_id = self.get_id_from_response(data)
                    if client_id:
                        self.created_clients.append(client_id)
                        self.log_result("Create B2C Client", True, 
                                      f"Client created with ID: {client_id}")
                    else:
                        self.log_result("Create B2C Client", False, 
                                      "Client created but no ID returned", data)
                else:
                    self.log_result("Create B2C Client", False, 
                                  "Client data validation failed", data)
            else:
                self.log_result("Create B2C Client", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Create B2C Client", False, f"Exception: {str(e)}")

    def test_list_clients(self):
        """Test listing clients"""
        try:
            response = self.session.get(f"{API_BASE}/clients")
            
            if response.status_code == 200:
                data = response.json()
                
                if isinstance(data, list):
                    if len(data) >= 2:  # Should have at least our 2 created clients
                        self.log_result("List Clients", True, 
                                      f"Retrieved {len(data)} clients")
                    else:
                        self.log_result("List Clients", False, 
                                      f"Expected at least 2 clients, got {len(data)}")
                else:
                    self.log_result("List Clients", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("List Clients", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("List Clients", False, f"Exception: {str(e)}")

    def test_get_single_client(self):
        """Test getting single client"""
        if not self.created_clients:
            self.log_result("Get Single Client", False, "No clients created to test")
            return
            
        try:
            client_id = self.created_clients[0]
            response = self.session.get(f"{API_BASE}/clients/{client_id}")
            
            if response.status_code == 200:
                data = response.json()
                
                returned_id = self.get_id_from_response(data)
                if returned_id == client_id:
                    self.log_result("Get Single Client", True, 
                                  f"Retrieved client {client_id}")
                else:
                    self.log_result("Get Single Client", False, 
                                  "Client ID mismatch", data)
            else:
                self.log_result("Get Single Client", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Get Single Client", False, f"Exception: {str(e)}")

    def test_create_articles(self):
        """Test creating articles"""
        articles_to_create = [
            {
                "libelle": "Consultation Expertise",
                "description": "Heure de consultation d'expertise technique",
                "prix_unitaire_ht": 150.00,
                "taux_tva": 20
            },
            {
                "libelle": "Formation Développement",
                "description": "Session de formation en développement web",
                "prix_unitaire_ht": 800.00,
                "taux_tva": 20
            }
        ]
        
        for i, article_data in enumerate(articles_to_create):
            try:
                response = self.session.post(f"{API_BASE}/articles", json=article_data)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    if data.get("libelle") == article_data["libelle"]:
                        article_id = self.get_id_from_response(data)
                        if article_id:
                            self.created_articles.append(article_id)
                            self.log_result(f"Create Article {i+1}", True, 
                                          f"Article '{article_data['libelle']}' created with ID: {article_id}")
                        else:
                            self.log_result(f"Create Article {i+1}", False, 
                                          "Article created but no ID returned", data)
                    else:
                        self.log_result(f"Create Article {i+1}", False, 
                                      "Article data validation failed", data)
                else:
                    self.log_result(f"Create Article {i+1}", False, 
                                  f"HTTP {response.status_code}", response.text)
                    
            except Exception as e:
                self.log_result(f"Create Article {i+1}", False, f"Exception: {str(e)}")

    def test_list_articles(self):
        """Test listing articles"""
        try:
            response = self.session.get(f"{API_BASE}/articles")
            
            if response.status_code == 200:
                data = response.json()
                
                if isinstance(data, list):
                    if len(data) >= 2:  # Should have at least our 2 created articles
                        self.log_result("List Articles", True, 
                                      f"Retrieved {len(data)} articles")
                    else:
                        self.log_result("List Articles", False, 
                                      f"Expected at least 2 articles, got {len(data)}")
                else:
                    self.log_result("List Articles", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("List Articles", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("List Articles", False, f"Exception: {str(e)}")

    def test_create_devis(self):
        """Test creating a devis (quote)"""
        if not self.created_clients or not self.created_articles:
            self.log_result("Create Devis", False, 
                          "Need clients and articles to create devis")
            return
            
        try:
            devis_data = {
                "client_id": self.created_clients[0],  # B2B client
                "date_validite": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
                "conditions": "Paiement à 30 jours nets",
                "lignes": [
                    {
                        "article_id": self.created_articles[0],
                        "description": "Consultation expertise technique",
                        "quantite": 5.0,
                        "prix_unitaire_ht": 150.00,
                        "taux_tva": 20.0
                    },
                    {
                        "article_id": self.created_articles[1],
                        "description": "Formation développement web",
                        "quantite": 1.0,
                        "prix_unitaire_ht": 800.00,
                        "taux_tva": 20.0
                    }
                ]
            }
            
            response = self.session.post(f"{API_BASE}/devis", json=devis_data)
            
            if response.status_code == 200:
                data = response.json()
                
                # Check numero generation (should be DEV-2024-XXXXX or DEV-2025-XXXXX)
                numero = data.get("numero", "")
                year = datetime.now().year
                if numero.startswith(f"DEV-{year}-"):
                    devis_id = self.get_id_from_response(data)
                    if devis_id:
                        self.created_devis.append(devis_id)
                        
                        # Verify total calculations
                        expected_ht = (5 * 150.00) + (1 * 800.00)  # 1550.00
                        expected_tva = expected_ht * 0.20  # 310.00
                        expected_ttc = expected_ht + expected_tva  # 1860.00
                        
                        actual_ht = data.get("total_ht", 0)
                        actual_tva = data.get("total_tva", 0)
                        actual_ttc = data.get("total_ttc", 0)
                        
                        if (abs(actual_ht - expected_ht) < 0.01 and 
                            abs(actual_tva - expected_tva) < 0.01 and 
                            abs(actual_ttc - expected_ttc) < 0.01):
                            
                            self.log_result("Create Devis", True, 
                                          f"Devis {numero} created with correct calculations: HT={actual_ht}€, TVA={actual_tva}€, TTC={actual_ttc}€")
                        else:
                            self.log_result("Create Devis", False, 
                                          f"Total calculations incorrect: expected HT={expected_ht}€, got {actual_ht}€", data)
                    else:
                        self.log_result("Create Devis", False, 
                                      "Devis created but no ID returned", data)
                else:
                    self.log_result("Create Devis", False, 
                                  f"Invalid numero format: {numero}", data)
            else:
                self.log_result("Create Devis", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Create Devis", False, f"Exception: {str(e)}")

    def test_list_devis(self):
        """Test listing devis"""
        try:
            response = self.session.get(f"{API_BASE}/devis")
            
            if response.status_code == 200:
                data = response.json()
                
                if isinstance(data, list):
                    if len(data) >= 1:  # Should have at least our created devis
                        self.log_result("List Devis", True, 
                                      f"Retrieved {len(data)} devis")
                    else:
                        self.log_result("List Devis", False, 
                                      f"Expected at least 1 devis, got {len(data)}")
                else:
                    self.log_result("List Devis", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("List Devis", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("List Devis", False, f"Exception: {str(e)}")

    def test_devis_status_transitions(self):
        """Test devis status transitions"""
        if not self.created_devis:
            self.log_result("Devis Status Transitions", False, 
                          "No devis created to test")
            return
            
        devis_id = self.created_devis[0]
        
        # Test ENVOYER (send)
        try:
            response = self.session.post(f"{API_BASE}/devis/{devis_id}/envoyer")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("statut") == "ENVOYE":
                    self.log_result("Devis Status: Envoyer", True, 
                                  f"Devis marked as ENVOYE")
                else:
                    self.log_result("Devis Status: Envoyer", False, 
                                  f"Expected ENVOYE status, got {data.get('statut')}", data)
            else:
                self.log_result("Devis Status: Envoyer", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Devis Status: Envoyer", False, f"Exception: {str(e)}")

        # Test ACCEPTER (accept)
        try:
            response = self.session.post(f"{API_BASE}/devis/{devis_id}/accepter")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("statut") == "ACCEPTE":
                    self.log_result("Devis Status: Accepter", True, 
                                  f"Devis marked as ACCEPTE")
                else:
                    self.log_result("Devis Status: Accepter", False, 
                                  f"Expected ACCEPTE status, got {data.get('statut')}", data)
            else:
                self.log_result("Devis Status: Accepter", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Devis Status: Accepter", False, f"Exception: {str(e)}")

    def test_transform_devis_to_facture(self):
        """Test transforming devis to facture"""
        if not self.created_devis:
            self.log_result("Transform Devis to Facture", False, 
                          "No devis created to transform")
            return
            
        try:
            devis_id = self.created_devis[0]
            response = self.session.post(f"{API_BASE}/devis/{devis_id}/transformer")
            
            if response.status_code == 200:
                data = response.json()
                
                # Check numero generation (should be FAC-2024-XXXXX or FAC-2025-XXXXX)
                numero = data.get("numero", "")
                year = datetime.now().year
                if numero.startswith(f"FAC-{year}-"):
                    facture_id = self.get_id_from_response(data)
                    if facture_id:
                        self.created_factures.append(facture_id)
                        
                        # Verify devis_id is linked
                        if data.get("devis_id") == devis_id:
                            self.log_result("Transform Devis to Facture", True, 
                                          f"Facture {numero} created from devis {devis_id}")
                        else:
                            self.log_result("Transform Devis to Facture", False, 
                                          "Devis ID not properly linked", data)
                    else:
                        self.log_result("Transform Devis to Facture", False, 
                                      "Facture created but no ID returned", data)
                else:
                    self.log_result("Transform Devis to Facture", False, 
                                  f"Invalid facture numero format: {numero}", data)
            else:
                self.log_result("Transform Devis to Facture", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Transform Devis to Facture", False, f"Exception: {str(e)}")

    def test_create_direct_facture(self):
        """Test creating direct facture"""
        if not self.created_clients or not self.created_articles:
            self.log_result("Create Direct Facture", False, 
                          "Need clients and articles to create facture")
            return
            
        try:
            facture_data = {
                "client_id": self.created_clients[1],  # B2C client
                "date_echeance": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
                "mode_paiement": "Virement bancaire",
                "type_transaction": "B2C",
                "lignes": [
                    {
                        "article_id": self.created_articles[0],
                        "description": "Consultation expertise",
                        "quantite": 2.0,
                        "prix_unitaire_ht": 150.00,
                        "taux_tva": 20.0
                    }
                ]
            }
            
            response = self.session.post(f"{API_BASE}/factures", json=facture_data)
            
            if response.status_code == 200:
                data = response.json()
                
                # Check numero generation
                numero = data.get("numero", "")
                year = datetime.now().year
                if numero.startswith(f"FAC-{year}-"):
                    facture_id = self.get_id_from_response(data)
                    if facture_id:
                        self.created_factures.append(facture_id)
                        
                        # Verify total calculations
                        expected_ht = 2 * 150.00  # 300.00
                        expected_tva = expected_ht * 0.20  # 60.00
                        expected_ttc = expected_ht + expected_tva  # 360.00
                        
                        actual_ht = data.get("total_ht", 0)
                        actual_tva = data.get("total_tva", 0)
                        actual_ttc = data.get("total_ttc", 0)
                        
                        if (abs(actual_ht - expected_ht) < 0.01 and 
                            abs(actual_tva - expected_tva) < 0.01 and 
                            abs(actual_ttc - expected_ttc) < 0.01):
                            
                            self.log_result("Create Direct Facture", True, 
                                          f"Facture {numero} created with correct calculations: HT={actual_ht}€, TVA={actual_tva}€, TTC={actual_ttc}€")
                        else:
                            self.log_result("Create Direct Facture", False, 
                                          f"Total calculations incorrect: expected HT={expected_ht}€, got {actual_ht}€", data)
                    else:
                        self.log_result("Create Direct Facture", False, 
                                      "Facture created but no ID returned", data)
                else:
                    self.log_result("Create Direct Facture", False, 
                                  f"Invalid numero format: {numero}", data)
            else:
                self.log_result("Create Direct Facture", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Create Direct Facture", False, f"Exception: {str(e)}")

    def test_list_factures(self):
        """Test listing factures"""
        try:
            response = self.session.get(f"{API_BASE}/factures")
            
            if response.status_code == 200:
                data = response.json()
                
                if isinstance(data, list):
                    if len(data) >= 1:  # Should have at least our created factures
                        self.log_result("List Factures", True, 
                                      f"Retrieved {len(data)} factures")
                    else:
                        self.log_result("List Factures", False, 
                                      f"Expected at least 1 facture, got {len(data)}")
                else:
                    self.log_result("List Factures", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("List Factures", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("List Factures", False, f"Exception: {str(e)}")

    def test_emettre_facture(self):
        """Test issuing facture"""
        if not self.created_factures:
            self.log_result("Emettre Facture", False, 
                          "No facture created to test")
            return
            
        try:
            facture_id = self.created_factures[0]
            response = self.session.post(f"{API_BASE}/factures/{facture_id}/emettre")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("statut") == "EMISE":
                    self.log_result("Emettre Facture", True, 
                                  f"Facture {facture_id} marked as EMISE")
                else:
                    self.log_result("Emettre Facture", False, 
                                  f"Expected EMISE status, got {data.get('statut')}", data)
            else:
                self.log_result("Emettre Facture", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Emettre Facture", False, f"Exception: {str(e)}")

    def test_get_facture_details(self):
        """Test getting facture details"""
        if not self.created_factures:
            self.log_result("Get Facture Details", False, 
                          "No facture created to test")
            return
            
        try:
            facture_id = self.created_factures[0]
            response = self.session.get(f"{API_BASE}/factures/{facture_id}")
            
            if response.status_code == 200:
                data = response.json()
                
                returned_id = self.get_id_from_response(data)
                if returned_id == facture_id:
                    self.log_result("Get Facture Details", True, 
                                  f"Retrieved facture {facture_id} details")
                else:
                    self.log_result("Get Facture Details", False, 
                                  "Facture ID mismatch", data)
            else:
                self.log_result("Get Facture Details", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Get Facture Details", False, f"Exception: {str(e)}")

    def test_create_paiement(self):
        """Test creating payment"""
        if not self.created_factures:
            self.log_result("Create Paiement", False, 
                          "No facture created to test payment")
            return
            
        try:
            # Get the facture details first to know the total
            facture_id = self.created_factures[0]
            facture_response = self.session.get(f"{API_BASE}/factures/{facture_id}")
            
            if facture_response.status_code != 200:
                self.log_result("Create Paiement", False, 
                              "Could not retrieve facture details")
                return
                
            facture_data = facture_response.json()
            total_ttc = facture_data.get("total_ttc", 0)
            
            paiement_data = {
                "facture_id": facture_id,
                "date_paiement": datetime.now().strftime("%Y-%m-%d"),
                "montant": total_ttc,
                "mode_paiement": "Virement bancaire",
                "reference_externe": "VIR20241201001"
            }
            
            response = self.session.post(f"{API_BASE}/paiements", json=paiement_data)
            
            if response.status_code == 200:
                data = response.json()
                
                paiement_id = self.get_id_from_response(data)
                if paiement_id:
                    self.created_paiements.append(paiement_id)
                    self.log_result("Create Paiement", True, 
                                  f"Payment {paiement_id} created for {total_ttc}€")
                else:
                    self.log_result("Create Paiement", False, 
                                  "Payment created but no ID returned", data)
            else:
                self.log_result("Create Paiement", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Create Paiement", False, f"Exception: {str(e)}")

    def test_list_paiements(self):
        """Test listing payments"""
        if not self.created_factures:
            self.log_result("List Paiements", False, 
                          "No facture created to test payments")
            return
            
        try:
            facture_id = self.created_factures[0]
            response = self.session.get(f"{API_BASE}/paiements", 
                                      params={"facture_id": facture_id})
            
            if response.status_code == 200:
                data = response.json()
                
                if isinstance(data, list):
                    if len(data) >= 1:  # Should have our payment
                        self.log_result("List Paiements", True, 
                                      f"Retrieved {len(data)} payments for facture {facture_id}")
                    else:
                        self.log_result("List Paiements", False, 
                                      f"Expected at least 1 payment, got {len(data)}")
                else:
                    self.log_result("List Paiements", False, 
                                  "Response is not a list", data)
            else:
                self.log_result("List Paiements", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("List Paiements", False, f"Exception: {str(e)}")

    def test_facture_auto_paid_status(self):
        """Test that facture is automatically marked as PAYEE after full payment"""
        if not self.created_factures:
            self.log_result("Facture Auto-Paid Status", False, 
                          "No facture created to test")
            return
            
        try:
            facture_id = self.created_factures[0]
            response = self.session.get(f"{API_BASE}/factures/{facture_id}")
            
            if response.status_code == 200:
                data = response.json()
                
                if data.get("statut") == "PAYEE":
                    self.log_result("Facture Auto-Paid Status", True, 
                                  f"Facture {facture_id} automatically marked as PAYEE after payment")
                else:
                    self.log_result("Facture Auto-Paid Status", False, 
                                  f"Expected PAYEE status, got {data.get('statut')}")
            else:
                self.log_result("Facture Auto-Paid Status", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Facture Auto-Paid Status", False, f"Exception: {str(e)}")

    def test_dashboard_stats_update(self):
        """Test that dashboard stats are updated after creating data"""
        try:
            response = self.session.get(f"{API_BASE}/dashboard")
            
            if response.status_code == 200:
                data = response.json()
                
                # Check if stats reflect our created data
                total_clients = data.get("total_clients", 0)
                total_articles = data.get("total_articles", 0)
                factures_payees = data.get("factures_payees", 0)
                
                stats_ok = True
                details = []
                
                if total_clients < 2:
                    stats_ok = False
                    details.append(f"Expected at least 2 clients, got {total_clients}")
                    
                if total_articles < 2:
                    stats_ok = False
                    details.append(f"Expected at least 2 articles, got {total_articles}")
                    
                if factures_payees < 1:
                    stats_ok = False
                    details.append(f"Expected at least 1 paid facture, got {factures_payees}")
                
                if stats_ok:
                    self.log_result("Dashboard Stats Update", True, 
                                  f"Dashboard reflects created data: {total_clients} clients, {total_articles} articles, {factures_payees} paid invoices")
                else:
                    self.log_result("Dashboard Stats Update", False, 
                                  "; ".join(details), data)
            else:
                self.log_result("Dashboard Stats Update", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Dashboard Stats Update", False, f"Exception: {str(e)}")

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("=== FACTURIUM API TESTING ===")
        print(f"Testing against: {API_BASE}")
        print("=" * 50)
        
        # Test basic endpoints
        self.test_dashboard()
        
        # Test clients
        self.test_create_b2b_client()
        self.test_create_b2c_client()
        self.test_list_clients()
        self.test_get_single_client()
        
        # Test articles
        self.test_create_articles()
        self.test_list_articles()
        
        # Test devis flow
        self.test_create_devis()
        self.test_list_devis()
        self.test_devis_status_transitions()
        self.test_transform_devis_to_facture()
        
        # Test factures flow
        self.test_create_direct_facture()
        self.test_list_factures()
        self.test_emettre_facture()
        self.test_get_facture_details()
        
        # Test payments
        self.test_create_paiement()
        self.test_list_paiements()
        self.test_facture_auto_paid_status()
        
        # Final verification
        self.test_dashboard_stats_update()
        
        # Summary
        print("=" * 50)
        print("=== TEST SUMMARY ===")
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Tests passed: {passed}/{total}")
        
        if passed == total:
            print("🎉 ALL TESTS PASSED!")
            return True
        else:
            print("❌ SOME TESTS FAILED:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
            return False

if __name__ == "__main__":
    tester = FacturiumAPITester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)