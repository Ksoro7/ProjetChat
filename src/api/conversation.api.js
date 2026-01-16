import { apiFetch } from "./apiClient.js";

/**
 * API client pour la gestion des conversations
 * @param {number} userId - ID de l'utilisateur connecté (obtenu via useAuth)
 */
export const Conversation = {
    create(data, userId) {
        // Le backend attend une structure Request<T> avec "datas" (liste) et "user"
        const request = {
            user: userId,
            datas: [data]
        };
        return apiFetch('conversation/create', {
            method: 'POST',
            body: request,
        });
    },

    // Get all conversations pour un utilisateur spécifique
    // Utilise GET avec query parameter userId
    getAll(userId) {
        if (userId) {
            return apiFetch(`conversation/getAll?userId=${userId}`);
        }
        return apiFetch('conversation/getAll');
    },

    // Get by criteria - retourne les conversations avec dernier message et nom interlocuteur
    getByCriteria(criteria, userId) {
        // Le backend attend une structure Request<T>
        const request = {
            user: userId,
            ...criteria
        };
        return apiFetch('conversation/getByCriteria', {
            method: 'POST',
            body: request,
        });
    },

    // Supprimer toutes les conversations pour un utilisateur (soft delete)
    deleteAllForUser(userId) {
        const request = {
            user: userId,
        };
        return apiFetch('conversation/deleteAllForUser', {
            method: 'POST',
            body: request,
        });
    },

    // Mettre à jour toutes les conversations d'un utilisateur
    updateAllForUser(userId, titre) {
        const request = {
            user: userId,
            datas: [{
                titre: titre
            }]
        };
        return apiFetch('conversation/updateAllForUser', {
            method: 'POST',
            body: request,
        });
    },

    /**
     * Upload la photo de profil d'une conversation
     * @param {number} conversationId - ID de la conversation
     * @param {string} photoBase64 - Photo en Base64 (avec ou sans préfixe data:image)
     * @returns {Promise} Réponse avec la conversation mise à jour
     */
    uploadPhoto(conversationId, photoBase64) {
        return apiFetch(`conversation/uploadPhoto?conversationId=${conversationId}`, {
            method: 'POST',
            body: { photoBase64 },
        });
    },
}