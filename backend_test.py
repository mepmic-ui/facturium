#!/usr/bin/env python3
"""
FACTURIUM v2.0 Backend API Testing Suite
Tests new authentication, PDF generation, exports, and e-reporting features
"""

import requests
import json
import uuid
import time
from datetime import datetime, date, timedelta

# Configuration
API_BASE = "https://facturium-mobile.preview.emergentagent.com/api"
TIMEOUT = 30

class FacturiumTester:
    def __init__(self):
        self.session = requests.Session()
        self.session.timeout = TIMEOUT
        self.session_token = None
        self.test_user_id = None
        self.test_client_id = None
        self.test_article_id = None
        self.test_devis_id = None
        self.test_facture_id = None
        
    def log(self, message, success=None):
        timestamp = datetime.now().strftime("%H:%M:%S")
        if success is True:
            print(f"✅ [{timestamp}] {message}")
        elif success is False:
            print(f"❌ [{timestamp}] {message}")
        else:
            print(f"ℹ️  [{timestamp}] {message}")
    
    def make_request(self, method, endpoint, data=None, headers=None, return_raw=False):
        """Make HTTP request with proper error handling"""
        url = f"{API_BASE}{endpoint}"
        
        # Add authorization header if we have a session token
        request_headers = {"Content-Type": "application/json"}
        if self.session_token:
            request_headers["Authorization"] = f"Bearer {self.session_token}"
        
        if headers:
            request_headers.update(headers)
        
        try:
            if method.upper() == "GET":
                response = self.session.get(url, headers=request_headers)
            elif method.upper() == "POST":
                response = self.session.post(url, json=data, headers=request_headers)
            elif method.upper() == "PUT":
                response = self.session.put(url, json=data, headers=request_headers)
            elif method.upper() == "DELETE":
                response = self.session.delete(url, headers=request_headers)
            else:
                raise ValueError(f"Unsupported HTTP method: {method}")
            
            if return_raw:
                return response
            
            # Check if response is JSON
            try:
                return response.status_code, response.json()
            except json.JSONDecodeError:
                return response.status_code, response.text
            
        except requests.exceptions.RequestException as e:
            self.log(f"Request error for {method} {url}: {str(e)}", False)
            return None, str(e)
    
    def test_auth_register(self):
        """Test user registration"""
        self.log("Testing user registration...")
        
        # Generate unique test user
        unique_id = uuid.uuid4().hex[:8]
        test_email = f"test{unique_id}@facturium.fr"
        
        user_data = {
            "email": test_email,
            "password": "test123",
            "name": "Test User",
            "entreprise_nom": "Test SARL"
        }
        
        status, response = self.make_request("POST", "/auth/register", user_data)
        
        if status == 200:
            self.session_token = response.get("session_token")
            self.test_user_id = response.get("user_id")
            self.log(f"User registration successful. User ID: {self.test_user_id}", True)
            return True
        else:
            self.log(f"Registration failed: {status} - {response}", False)
            return False
    
    def test_auth_me(self):
        """Test get current user info"""
        self.log("Testing get current user...")
        
        status, response = self.make_request("GET", "/auth/me")
        
        if status == 200 and response.get("user_id") == self.test_user_id:
            self.log("User info retrieval successful", True)
            return True
        else:
            self.log(f"Get user info failed: {status} - {response}", False)
            return False
    
    def test_auth_entreprise_update(self):
        """Test entreprise info update"""
        self.log("Testing entreprise info update...")
        
        update_data = {
            "entreprise_siret": "12345678901234",
            "entreprise_tva": "FR12345678901"
        }
        
        status, response = self.make_request("PUT", "/auth/entreprise", update_data)
        
        if status == 200 and response.get("entreprise_siret") == "12345678901234":
            self.log("Entreprise info update successful", True)
            return True
        else:
            self.log(f"Entreprise update failed: {status} - {response}", False)
            return False
    
    def test_auth_login(self):
        """Test user login with existing credentials"""
        self.log("Testing user login...")
        
        # First logout to clear session
        self.make_request("POST", "/auth/logout")
        self.session_token = None
        
        # Try to login with registered credentials
        login_data = {
            "email": f"test{uuid.uuid4().hex[:8]}@facturium.fr",  # This will fail
            "password": "test123"
        }
        
        status, response = self.make_request("POST", "/auth/login", login_data)
        
        if status == 401:
            self.log("Login correctly rejected invalid credentials", True)
            return True
        else:
            self.log(f"Login test unexpected result: {status} - {response}", False)
            return False
    
    def test_auth_logout(self):
        """Test user logout"""
        self.log("Testing user logout...")
        
        status, response = self.make_request("POST", "/auth/logout")
        
        if status == 200 and "Déconnecté" in str(response):
            self.log("Logout successful", True)
            return True
        else:
            self.log(f"Logout failed: {status} - {response}", False)
            return False
    
    def setup_test_data(self):
        """Create test client, article, devis, and facture for PDF/export testing"""
        self.log("Setting up test data...")
        
        # Re-register for fresh session
        if not self.test_auth_register():
            return False
        
        # Create test client
        client_data = {
            "type_client": "B2B",
            "raison_sociale": "Client Test SARL",
            "siret": "98765432109876",
            "tva_intracom": "FR98765432109",
            "adresse_ligne1": "123 Rue de Test",
            "code_postal": "75001",
            "ville": "Paris",
            "pays": "France",
            "email": "client@test.fr",
            "telephone": "0123456789"
        }
        
        status, response = self.make_request("POST", "/clients", client_data)
        if status != 200:
            self.log(f"Failed to create test client: {status} - {response}", False)
            return False
        
        self.test_client_id = response.get("_id")
        self.log(f"Test client created: {self.test_client_id}", True)
        
        # Create test article
        article_data = {
            "libelle": "Service de Test",
            "description": "Service de test pour génération PDF",
            "prix_unitaire_ht": 100.0,
            "taux_tva": 20.0
        }
        
        status, response = self.make_request("POST", "/articles", article_data)
        if status != 200:
            self.log(f"Failed to create test article: {status} - {response}", False)
            return False
        
        self.test_article_id = response.get("_id")
        self.log(f"Test article created: {self.test_article_id}", True)
        
        # Create test devis
        devis_data = {
            "client_id": self.test_client_id,
            "date_validite": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
            "conditions": "Conditions de test",
            "lignes": [
                {
                    "article_id": self.test_article_id,
                    "description": "Service de test",
                    "quantite": 2.0,
                    "prix_unitaire_ht": 100.0,
                    "taux_tva": 20.0
                }
            ]
        }
        
        status, response = self.make_request("POST", "/devis", devis_data)
        if status != 200:
            self.log(f"Failed to create test devis: {status} - {response}", False)
            return False
        
        self.test_devis_id = response.get("_id")
        self.log(f"Test devis created: {self.test_devis_id}", True)
        
        # Create test facture
        facture_data = {
            "client_id": self.test_client_id,
            "date_echeance": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
            "mode_paiement": "Virement bancaire",
            "type_transaction": "B2B",
            "lignes": [
                {
                    "article_id": self.test_article_id,
                    "description": "Service de test",
                    "quantite": 1.0,
                    "prix_unitaire_ht": 150.0,
                    "taux_tva": 20.0
                }
            ]
        }
        
        status, response = self.make_request("POST", "/factures", facture_data)
        if status != 200:
            self.log(f"Failed to create test facture: {status} - {response}", False)
            return False
        
        self.test_facture_id = response.get("_id")
        self.log(f"Test facture created: {self.test_facture_id}", True)
        
        # Emit the facture to enable PDF generation
        status, response = self.make_request("POST", f"/factures/{self.test_facture_id}/emettre")
        if status != 200:
            self.log(f"Failed to emit facture: {status} - {response}", False)
            return False
        
        self.log("Test data setup complete", True)
        return True
    
    def test_pdf_facture(self):
        """Test PDF generation for factures"""
        self.log("Testing facture PDF generation...")
        
        if not self.test_facture_id:
            self.log("No test facture available", False)
            return False
        
        response = self.make_request("GET", f"/factures/{self.test_facture_id}/pdf", return_raw=True)
        
        if response and response.status_code == 200:
            content_type = response.headers.get("content-type", "")
            if "application/pdf" in content_type:
                content_length = len(response.content)
                self.log(f"Facture PDF generated successfully ({content_length} bytes)", True)
                return True
            else:
                self.log(f"Wrong content type: {content_type}", False)
                return False
        else:
            status = response.status_code if response else "No response"
            self.log(f"Facture PDF generation failed: {status}", False)
            return False
    
    def test_pdf_devis(self):
        """Test PDF generation for devis"""
        self.log("Testing devis PDF generation...")
        
        if not self.test_devis_id:
            self.log("No test devis available", False)
            return False
        
        response = self.make_request("GET", f"/devis/{self.test_devis_id}/pdf", return_raw=True)
        
        if response and response.status_code == 200:
            content_type = response.headers.get("content-type", "")
            if "application/pdf" in content_type:
                content_length = len(response.content)
                self.log(f"Devis PDF generated successfully ({content_length} bytes)", True)
                return True
            else:
                self.log(f"Wrong content type: {content_type}", False)
                return False
        else:
            status = response.status_code if response else "No response"
            self.log(f"Devis PDF generation failed: {status}", False)
            return False
    
    def test_export_fec(self):
        """Test FEC export"""
        self.log("Testing FEC export...")
        
        # Use current year date range
        date_debut = "20260101"
        date_fin = "20261231"
        
        response = self.make_request("GET", f"/export/fec?date_debut={date_debut}&date_fin={date_fin}", return_raw=True)
        
        if response and response.status_code == 200:
            content_type = response.headers.get("content-type", "")
            if "text/plain" in content_type:
                content = response.text
                # Check FEC format
                if "JournalCode|JournalLib|EcritureNum" in content:
                    lines = content.split('\n')
                    self.log(f"FEC export successful ({len(lines)} lines)", True)
                    return True
                else:
                    self.log("FEC format validation failed", False)
                    return False
            else:
                self.log(f"Wrong content type: {content_type}", False)
                return False
        else:
            status = response.status_code if response else "No response"
            self.log(f"FEC export failed: {status}", False)
            return False
    
    def test_export_csv_factures(self):
        """Test CSV export for factures"""
        self.log("Testing CSV factures export...")
        
        date_debut = "20260101"
        date_fin = "20261231"
        
        response = self.make_request("GET", f"/export/csv?type_export=factures&date_debut={date_debut}&date_fin={date_fin}", return_raw=True)
        
        if response and response.status_code == 200:
            content_type = response.headers.get("content-type", "")
            if "text/csv" in content_type:
                content = response.text
                # Check CSV header
                if "Numéro;Date;Client ID" in content:
                    lines = content.split('\n')
                    self.log(f"CSV factures export successful ({len(lines)} lines)", True)
                    return True
                else:
                    self.log("CSV factures format validation failed", False)
                    return False
            else:
                self.log(f"Wrong content type: {content_type}", False)
                return False
        else:
            status = response.status_code if response else "No response"
            self.log(f"CSV factures export failed: {status}", False)
            return False
    
    def test_export_csv_clients(self):
        """Test CSV export for clients"""
        self.log("Testing CSV clients export...")
        
        response = self.make_request("GET", "/export/csv?type_export=clients", return_raw=True)
        
        if response and response.status_code == 200:
            content_type = response.headers.get("content-type", "")
            if "text/csv" in content_type:
                content = response.text
                # Check CSV header
                if "Type;Raison sociale;Nom" in content:
                    lines = content.split('\n')
                    self.log(f"CSV clients export successful ({len(lines)} lines)", True)
                    return True
                else:
                    self.log("CSV clients format validation failed", False)
                    return False
            else:
                self.log(f"Wrong content type: {content_type}", False)
                return False
        else:
            status = response.status_code if response else "No response"
            self.log(f"CSV clients export failed: {status}", False)
            return False
    
    def test_export_csv_articles(self):
        """Test CSV export for articles"""
        self.log("Testing CSV articles export...")
        
        response = self.make_request("GET", "/export/csv?type_export=articles", return_raw=True)
        
        if response and response.status_code == 200:
            content_type = response.headers.get("content-type", "")
            if "text/csv" in content_type:
                content = response.text
                # Check CSV header
                if "Référence;Libellé;Description" in content:
                    lines = content.split('\n')
                    self.log(f"CSV articles export successful ({len(lines)} lines)", True)
                    return True
                else:
                    self.log("CSV articles format validation failed", False)
                    return False
            else:
                self.log(f"Wrong content type: {content_type}", False)
                return False
        else:
            status = response.status_code if response else "No response"
            self.log(f"CSV articles export failed: {status}", False)
            return False
    
    def test_ereporting_send(self):
        """Test e-reporting send"""
        self.log("Testing e-reporting send...")
        
        if not self.test_facture_id:
            self.log("No test facture available", False)
            return False
        
        status, response = self.make_request("POST", f"/factures/{self.test_facture_id}/e-reporting")
        
        if status == 200:
            identifiant = response.get("identifiant", "")
            statut = response.get("statut", "")
            plateforme = response.get("plateforme", "")
            
            if identifiant.startswith("PPF-") and statut and "PPF" in plateforme:
                self.log(f"e-reporting sent successfully. ID: {identifiant}, Status: {statut}", True)
                return True
            else:
                self.log(f"e-reporting response validation failed: {response}", False)
                return False
        else:
            self.log(f"e-reporting send failed: {status} - {response}", False)
            return False
    
    def test_ereporting_logs(self):
        """Test e-reporting logs retrieval"""
        self.log("Testing e-reporting logs...")
        
        status, response = self.make_request("GET", "/e-reporting/logs")
        
        if status == 200:
            if isinstance(response, list):
                self.log(f"e-reporting logs retrieved successfully ({len(response)} entries)", True)
                return True
            else:
                self.log(f"e-reporting logs format error: {response}", False)
                return False
        else:
            self.log(f"e-reporting logs failed: {status} - {response}", False)
            return False
    
    def run_all_tests(self):
        """Run all V2.0 feature tests"""
        self.log("🚀 Starting FACTURIUM v2.0 Backend API Tests", None)
        self.log(f"API Base URL: {API_BASE}", None)
        
        test_results = {}
        
        # Authentication tests
        self.log("\n📋 Testing Authentication APIs...", None)
        test_results["auth_register"] = self.test_auth_register()
        test_results["auth_me"] = self.test_auth_me()
        test_results["auth_entreprise_update"] = self.test_auth_entreprise_update()
        test_results["auth_login"] = self.test_auth_login()
        test_results["auth_logout"] = self.test_auth_logout()
        
        # Setup test data for other tests
        self.log("\n🔧 Setting up test data...", None)
        if not self.setup_test_data():
            self.log("Test data setup failed - skipping dependent tests", False)
            return test_results
        
        # PDF generation tests
        self.log("\n📄 Testing PDF Generation (Factur-X)...", None)
        test_results["pdf_facture"] = self.test_pdf_facture()
        test_results["pdf_devis"] = self.test_pdf_devis()
        
        # Export tests
        self.log("\n📊 Testing Export Comptable...", None)
        test_results["export_fec"] = self.test_export_fec()
        test_results["export_csv_factures"] = self.test_export_csv_factures()
        test_results["export_csv_clients"] = self.test_export_csv_clients()
        test_results["export_csv_articles"] = self.test_export_csv_articles()
        
        # e-Reporting tests
        self.log("\n📡 Testing e-Reporting Mock System...", None)
        test_results["ereporting_send"] = self.test_ereporting_send()
        test_results["ereporting_logs"] = self.test_ereporting_logs()
        
        # Summary
        self.log("\n📋 Test Results Summary:", None)
        passed = sum(1 for result in test_results.values() if result is True)
        total = len(test_results)
        
        for test_name, result in test_results.items():
            status_icon = "✅" if result else "❌"
            self.log(f"{status_icon} {test_name.replace('_', ' ').title()}")
        
        self.log(f"\n🎯 Overall Result: {passed}/{total} tests passed", passed == total)
        
        return test_results

def main():
    tester = FacturiumTester()
    results = tester.run_all_tests()
    
    # Exit with error code if any tests failed
    failed_tests = [name for name, result in results.items() if not result]
    if failed_tests:
        print(f"\n❌ Failed tests: {', '.join(failed_tests)}")
        exit(1)
    else:
        print(f"\n🎉 All tests passed!")
        exit(0)

if __name__ == "__main__":
    main()