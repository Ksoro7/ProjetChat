import { apiFetch } from "./apiClient";

/**
 * API client pour la gestion des messages
 * @param {number} userId - ID de l'utilisateur connecté (obtenu via useAuth)
 */
export const Message = {
    // Créer un message
    // Si conversationId est null et recipientId est présent, le backend créera automatiquement une conversation privée
    create(data, userId) {
        // Le backend attend une structure Request<T> avec "datas" (liste) et "user"
        const request = {
            user: userId,
            datas: [data]
        };
        return apiFetch('message/create', {
            method: 'POST',
            body: request,
        });
    },

    // Récupérer les messages d'une conversation
    // Utilise la méthode dédiée getAllByConversationId qui garantit de récupérer TOUS les messages
    getByConversationId(conversationId, userId) {
        // Utiliser la nouvelle méthode dédiée qui garantit de récupérer TOUS les messages
        console.log(`📤 Requête pour récupérer TOUS les messages de conversationId: ${conversationId}, userId: ${userId}`);
        
        return apiFetch(`message/getAllByConversationId?conversationId=${conversationId}&userId=${userId}`, {
            method: 'GET',
        });
    },

    // Get by criteria générique
    getByCriteria(criteria, userId) {
        const request = {
            user: userId,
            ...criteria
        };
        return apiFetch('message/getByCriteria', {
            method: 'POST',
            body: request,
        });
    },

    update(data, userId) {
        const request = {
            user: userId,
            datas: [data]
        };
        return apiFetch('message/update', {
            method: 'POST',
            body: request,
        });
    },

    // Supprimer un message (soft delete - HistoriqueSuppressionMessage)
    // Le message est caché uniquement pour l'utilisateur qui le supprime
    delete(data, userId) {
        const request = {
            user: userId,
            datas: [data]
        };
        return apiFetch('message/delete', {
            method: 'POST',
            body: request,
        });
    },

    // Supprimer un message pour tous (hard delete)
    // Pour les groupes : uniquement l'admin peut supprimer
    // Pour les conversations privées : l'auteur du message peut supprimer
    deleteForAll(data, userId) {
        const request = {
            user: userId,
            datas: [data]
        };
        return apiFetch('message/deleteForAll', {
            method: 'POST',
            body: request,
        });
    }
}
