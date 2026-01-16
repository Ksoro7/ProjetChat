import { apiFetch } from './apiClient';

/**
 * API client pour la gestion des utilisateurs
 * Note: Pour create, on utilise user: 1 (admin système) car l'utilisateur n'existe pas encore
 */
export const CreateUser = {
  /**
   * Recherche un utilisateur par email (insensible à la casse)
   * @param {string} email - Email de l'utilisateur à rechercher (sera normalisé en minuscules)
   * @returns {Promise} Réponse avec l'utilisateur trouvé ou liste vide
   */
  findByEmail(email) {
    // Normaliser l'email en minuscules pour la recherche
    const normalizedEmail = email ? email.trim().toLowerCase() : email;
    
    const request = {
      user: 1, // Admin système pour la recherche
      data: {
        emailParam: {
          operator: "=",
          start: normalizedEmail
        },
        isDeletedParam: {
          operator: "=",
          start: false
        }
      }
    };
    return apiFetch('user/getByCriteria', {
      method: 'POST',
      body: request,
    });
  },

  create(data) {
    // Le backend attend une structure Request<T> avec "datas" (liste) et "user" (ID utilisateur qui fait la requête)
    // user: 1 est l'ID d'un utilisateur existant dans la BDD (utilisateur système/admin)
    const request = {
      user: 1,
      datas: [data]
    };
    return apiFetch('user/create', {
      method: 'POST',
      body: request,
    });
  },

  update(data) {
    // Le backend attend une structure Request<T> avec "datas" (liste) et "user" (ID utilisateur qui fait la requête)
    const request = {
      user: 1,
      datas: [data]
    };
    return apiFetch('user/update', {
      method: 'POST',
      body: request,
    });
  },

  /**
   * Récupère tous les utilisateurs actifs (pour sélectionner un destinataire)
   * @param {number} currentUserId - ID de l'utilisateur connecté (pour l'exclure de la liste)
   * @returns {Promise} Réponse avec la liste des utilisateurs
   * @deprecated Utiliser getAvailableUsersForConversation() à la place (logique backend)
   */
  getAll(currentUserId) {
    const request = {
      user: currentUserId || 1,
      data: {
        isDeletedParam: {
          operator: "=",
          start: false
        }
      },
      isSimpleLoading: true // Pour charger rapidement
    };
    return apiFetch('user/getByCriteria', {
      method: 'POST',
      body: request,
    });
  },

  /**
   * Récupère les utilisateurs disponibles pour une conversation (logique backend)
   * Exclut automatiquement l'utilisateur connecté et les membres existants de la conversation
   * @param {number} userId - ID de l'utilisateur connecté
   * @param {number} conversationId - ID de la conversation (optionnel, null pour nouvelle conversation)
   * @returns {Promise} Réponse avec la liste des utilisateurs disponibles
   */
  getAvailableUsersForConversation(userId, conversationId = null) {
    const url = conversationId 
      ? `user/getAvailableUsersForConversation?userId=${userId}&conversationId=${conversationId}`
      : `user/getAvailableUsersForConversation?userId=${userId}`;
    return apiFetch(url);
  },

  /**
   * Récupère un utilisateur par son ID
   * @param {number} userId - ID de l'utilisateur à récupérer
   * @returns {Promise} Réponse avec l'utilisateur
   */
  getById(userId) {
    return apiFetch(`user/getById?userId=${userId}`, {
      method: 'GET',
    });
  },

  /**
   * Upload la photo de profil de l'utilisateur
   * @param {number} userId - ID de l'utilisateur connecté
   * @param {string} photoBase64 - Photo en Base64 (avec ou sans préfixe data:image)
   * @returns {Promise} Réponse avec l'utilisateur mis à jour
   */
  uploadPhoto(userId, photoBase64) {
    return apiFetch(`user/uploadPhoto?userId=${userId}`, {
      method: 'POST',
      body: { photoBase64 },
    });
  },
};
