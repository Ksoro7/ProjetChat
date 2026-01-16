import { apiFetch } from "./apiClient";

/**
 * API client pour la gestion des paramètres utilisateur (settings)
 */
export const UserSettings = {
    /**
     * Récupère les settings d'un utilisateur par son userId
     * @param {number} userId - ID de l'utilisateur
     * @returns {Promise} Réponse avec les settings
     */
    getByUserId(userId) {
        return apiFetch(`userSettings/getByUserId?userId=${userId}`);
    },

    /**
     * Met à jour les settings d'un utilisateur
     * @param {Object} settingsData - Données des settings à mettre à jour (theme, notificationsEnabled, language, userId)
     * @param {number} userId - ID de l'utilisateur qui fait la requête
     * @returns {Promise} Réponse avec les settings mis à jour
     */
    update(settingsData, userId) {
        const request = {
            user: userId,
            datas: [settingsData]
        };
        return apiFetch('userSettings/update', {
            method: 'POST',
            body: request,
        });
    },

    /**
     * Crée de nouveaux settings pour un utilisateur
     * @param {Object} settingsData - Données des settings (theme, notificationsEnabled, language, userId)
     * @param {number} userId - ID de l'utilisateur qui fait la requête
     * @returns {Promise} Réponse avec les settings créés
     */
    create(settingsData, userId) {
        const request = {
            user: userId,
            datas: [settingsData]
        };
        return apiFetch('userSettings/create', {
            method: 'POST',
            body: request,
        });
    },
};
