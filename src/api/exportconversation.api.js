import { apiFetch } from "./apiClient.js";

// Utiliser la même variable d'environnement que apiClient.js pour la cohérence
// Note: Pour les téléchargements de fichiers, on utilise fetch directement (pas apiFetch qui attend du JSON)
const getBaseUrl = () => {
  // Essayer d'utiliser la même logique que apiClient.js
  const baseUrl = import.meta.env.VITE_API_URL;
  if (!baseUrl) {
    console.warn('⚠️ VITE_API_URL non défini, utilisation de http://localhost:8080 par défaut');
    return 'http://localhost:8080';
  }
  return baseUrl;
};

/**
 * API client pour l'export des conversations
 * Le backend gère toute la logique : création du fichier, validation, headers HTTP
 * Le frontend appelle simplement l'API et déclenche le téléchargement
 */
export const ExportConversation = {
    /**
     * Exporter une conversation individuelle (Excel)
     * Le backend retourne directement le fichier Excel avec les headers HTTP corrects
     * Le frontend télécharge simplement le fichier depuis l'endpoint
     */
    exportSingleConversation(conversationId, userId) {
        const baseUrl = getBaseUrl();
        const url = `${baseUrl}/export/conversation?conversationId=${conversationId}&userId=${userId}`;
        
        console.log('📥 Export conversation - URL:', url);
        console.log('📥 Export conversation - conversationId:', conversationId, ', userId:', userId);
        
        return fetch(url, { method: 'GET' })
            .then(response => {
                console.log('📥 Export conversation - Response status:', response.status);
                console.log('📥 Export conversation - Response headers:', Object.fromEntries(response.headers.entries()));
                
                // Gérer les erreurs HTTP
                if (!response.ok) {
                    // Essayer de lire le message d'erreur depuis les headers ou le body
                    const errorHeader = response.headers.get('X-Error-Message');
                    return response.text().then(errorText => {
                        const errorMsg = errorHeader || errorText || `Erreur HTTP ${response.status}`;
                        console.error('❌ Export conversation - Erreur:', errorMsg);
                        console.error('❌ Export conversation - Response body:', errorText);
                        throw new Error(errorMsg);
                    });
                }
                
                // Retourner le blob (fichier binaire Excel)
                return response.blob();
            })
            .then(blob => {
                console.log('✅ Export conversation - Blob reçu, taille:', blob.size, 'bytes');
                
                // ✅ TÉLÉCHARGEMENT DIRECT : Créer un lien temporaire et déclencher le téléchargement
                const blobUrl = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = blobUrl;
                
                // Le nom du fichier est déjà défini dans le header Content-Disposition du backend
                // Mais on peut aussi le définir manuellement si nécessaire
                link.download = `conversation_${conversationId}.xlsx`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(blobUrl); // Libérer la mémoire
                
                console.log('✅ Export conversation - Téléchargement déclenché');
            })
            .catch(error => {
                console.error('❌ Export conversation - Erreur complète:', error);
                throw error;
            });
    },

    /**
     * Exporter toutes les conversations d'un utilisateur (ZIP)
     * Le backend retourne directement le fichier ZIP avec les headers HTTP corrects
     * Le frontend télécharge simplement le fichier depuis l'endpoint
     */
    exportAllForUser(userId) {
        const baseUrl = getBaseUrl();
        const url = `${baseUrl}/export/user?userId=${userId}`;
        
        console.log('📥 Export toutes conversations - URL:', url);
        console.log('📥 Export toutes conversations - userId:', userId);
        
        return fetch(url, { method: 'GET' })
            .then(response => {
                console.log('📥 Export toutes conversations - Response status:', response.status);
                
                // Gérer les erreurs HTTP
                if (!response.ok) {
                    const errorMsg = response.headers.get('X-Error-Message') 
                        || `Erreur HTTP ${response.status}`;
                    console.error('❌ Export toutes conversations - Erreur:', errorMsg);
                    throw new Error(errorMsg);
                }
                
                // Retourner le blob (fichier binaire ZIP)
                return response.blob();
            })
            .then(blob => {
                console.log('✅ Export toutes conversations - Blob reçu, taille:', blob.size, 'bytes');
                
                // ✅ TÉLÉCHARGEMENT DIRECT : Créer un lien temporaire et déclencher le téléchargement
                const blobUrl = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = blobUrl;
                
                // Le nom du fichier est déjà défini dans le header Content-Disposition du backend
                // Mais on peut aussi le définir manuellement si nécessaire
                link.download = `export_user_${userId}.zip`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(blobUrl); // Libérer la mémoire
                
                console.log('✅ Export toutes conversations - Téléchargement déclenché');
            })
            .catch(error => {
                console.error('❌ Export toutes conversations - Erreur complète:', error);
                throw error;
            });
    },

    // Exporter toutes les conversations (admin - GET avec query param)
    exportAll(adminId) {
        return apiFetch(`export/all?adminId=${adminId}`);
    }
}