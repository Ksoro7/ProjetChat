import { apiFetch } from "./apiClient.js";

/**
 * API client pour la gestion des membres de conversation (ConversationUser)
 * @param {number} userId - ID de l'utilisateur connecté (obtenu via useAuth)
 */
export const ConversationUser = {
    // Ajouter un ou plusieurs utilisateurs à une conversation
    // Le backend gère toute la logique : validation, permissions, etc.
    addUserToConversation(data, userId) {
        // Accepter soit un seul objet, soit un tableau d'objets
        const membersData = Array.isArray(data) ? data : [data];
        
        const request = {
            user: userId,
            datas: membersData // Le backend peut traiter plusieurs membres en une seule requête
        };
        
        console.log('📤 Ajout de membres - Nombre:', membersData.length, ', Données:', membersData);
        
        return apiFetch('conversationUser/create', {
            method: 'POST',
            body: request,
        });
    },

    updateUserInConversation(data, userId) {
        const request = {
            user: userId,
            datas: [data]
        };
        return apiFetch('conversationUser/update', {
            method: 'POST',
            body: request,
        });
    },

    deleteUserFromConversation(data, userId) {
        const request = {
            user: userId,
            datas: [data]
        };
        return apiFetch('conversationUser/delete', {
            method: 'POST',
            body: request,
        });
    },

    // Récupérer les utilisateurs d'une conversation (ancienne méthode - gardée pour compatibilité)
    getByConversationId(conversationId, userId) {
        const request = {
            user: userId,
            data: {
                conversationIdParam: {
                    operator: "=",
                    start: conversationId,
                    end: null,
                    datas: null
                },
                isDeletedParam: {
                    operator: "=",
                    start: false,
                    end: null,
                    datas: null
                }
            }
        };
        return apiFetch('conversationUser/getByCriteria', {
            method: 'POST',
            body: request,
        });
    },

    // Récupérer uniquement les membres actifs d'une conversation (nouvelle méthode - logique backend)
    getActiveMembers(conversationId, userId) {
        return apiFetch(`conversationUser/getActiveMembers?conversationId=${conversationId}&userId=${userId}`);
    },

    // Vérifier si un utilisateur est admin d'une conversation (nouvelle méthode - logique backend)
    isUserAdmin(conversationId, userId) {
        return apiFetch(`conversationUser/isAdmin?conversationId=${conversationId}&userId=${userId}`);
    },

    // Quitter un groupe (soft leave - hasLeft = true)
    leave(conversationId, userId) {
        const request = {
            user: userId,
            data: {
                conversationId: conversationId
            }
        };
        return apiFetch('conversationUser/leave', {
            method: 'POST',
            body: request,
        });
    },

    // Quitter définitivement un groupe (hasDefinitivelyLeft = true)
    leaveDefinitive(conversationId, userId) {
        const request = {
            user: userId,
            data: {
                conversationId: conversationId
            }
        };
        return apiFetch('conversationUser/leaveDefinitive', {
            method: 'POST',
            body: request,
        });
    },

    // Transférer le rôle admin à un autre membre (admin uniquement)
    transferAdmin(conversationId, newAdminUserId, userId) {
        const request = {
            user: userId,
            datas: [{
                conversationId: conversationId,
                userId: newAdminUserId
            }]
        };
        return apiFetch('conversationUser/transferAdmin', {
            method: 'POST',
            body: request,
        });
    },

    // Retirer un membre du groupe (admin uniquement)
    removeMember(conversationId, memberUserId, userId) {
        const request = {
            user: userId,
            datas: [{
                conversationId: conversationId,
                userId: memberUserId
            }]
        };
        return apiFetch('conversationUser/removeMember', {
            method: 'POST',
            body: request,
        });
    },
}