import { Platform, Alert } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

/**
 * Télécharge et partage un PDF (devis ou facture)
 * - Sur le web : ouvre dans un nouvel onglet
 * - Sur mobile natif : télécharge puis propose le partage/sauvegarde
 */
export async function downloadAndSharePdf(
  docType: 'devis' | 'factures',
  docId: string,
  filename: string
): Promise<void> {
  const pdfUrl = `${API_URL}/api/${docType}/${docId}/pdf`;

  if (Platform.OS === 'web') {
    // Sur le web, ouvrir dans un nouvel onglet
    if (typeof window !== 'undefined') {
      window.open(pdfUrl, '_blank');
    }
    return;
  }

  // Sur mobile natif (iOS/Android)
  try {
    const fileUri = `${FileSystem.documentDirectory}${filename}.pdf`;

    const downloadResult = await FileSystem.downloadAsync(pdfUrl, fileUri);

    if (downloadResult.status !== 200) {
      throw new Error(`Erreur HTTP ${downloadResult.status}`);
    }

    // Vérifier si le partage est disponible
    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/pdf',
        dialogTitle: `${filename}.pdf`,
        UTI: 'com.adobe.pdf',
      });
    } else {
      Alert.alert(
        'Téléchargement terminé',
        `Le fichier ${filename}.pdf a été enregistré.`
      );
    }
  } catch (error: any) {
    console.error('Erreur téléchargement PDF:', error);
    Alert.alert('Erreur', 'Impossible de télécharger le PDF. Veuillez réessayer.');
  }
}
