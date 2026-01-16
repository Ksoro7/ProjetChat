import React, { useEffect, useState, useRef } from 'react';
import {
  Search, MoreVertical, Paperclip, Smile, Mic, Send,
  Phone, Video, Image as ImageIcon, Menu, Settings, LogOut,
  User, Bell, Lock, HelpCircle, Users, Trash2, Download, X, Plus, MessageSquare
} from 'lucide-react';
import { Conversation } from '../api/conversation.api';
import { Message } from '../api/message.api';
import { ConversationUser } from '../api/conversationuser.api';
import { ExportConversation } from '../api/exportconversation.api';
import { CreateUser } from '../api/user.api';
import { useAuth } from '../contexts/AuthContext';
import Toast from '../components/Toast';

export default function ChatApp() {
  const {
    userId,
    logout,
    currentUser,
    loadUserProfile,
    updateUserProfile,
    loadingProfile,
    settings,
    updateSettings,
  } = useAuth();
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [message, setMessage] = useState('');
  const [showSidebar, setShowSidebar] = useState(true);
  const [showMenu, setShowMenu] = useState(false); // Menu sidebar
  const [showChatMenu, setShowChatMenu] = useState(false); // Menu header chat
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [newChatRecipientId, setNewChatRecipientId] = useState(null);

  // Données réelles
  const [conversations, setConversations] = useState([]);
  const [conversationsWithUsers, setConversationsWithUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState(null);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [showDeleteMenu, setShowDeleteMenu] = useState(null); // ID du message pour lequel afficher le menu
  
  // États pour le modal de nouvelle conversation
  const [availableUsers, setAvailableUsers] = useState([]);
  const [searchUserQuery, setSearchUserQuery] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  
  // État pour la recherche de conversations
  const [searchConversationQuery, setSearchConversationQuery] = useState('');
  
  // État pour le filtrage des conversations (Toutes / Groupes)
  const [conversationFilter, setConversationFilter] = useState('all'); // 'all' ou 'groups'
  
  // États pour les modals
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showConversationProfileModal, setShowConversationProfileModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [profileForm, setProfileForm] = useState({ nom: '', prenoms: '', email: '' });
  const [profileError, setProfileError] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const profilePhotoInputRef = useRef(null);
  
  // États pour le profil de conversation
  const [conversationProfilePhotoPreview, setConversationProfilePhotoPreview] = useState(null);
  const [uploadingConversationPhoto, setUploadingConversationPhoto] = useState(false);
  const conversationProfilePhotoInputRef = useRef(null);
  
  // Toast state
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });
  
  // Helper pour afficher un toast
  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type });
  };

  // Fonction pour redimensionner et compresser une image
  const resizeImage = (file, maxWidth = 800, maxHeight = 800, quality = 0.8) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (e) => {
        const img = new window.Image();
        img.src = e.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Calculer les nouvelles dimensions en gardant le ratio
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width;
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height;
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Convertir en Base64 avec compression
          canvas.toBlob(
            (blob) => {
              const reader = new FileReader();
              reader.readAsDataURL(blob);
              reader.onloadend = () => {
                resolve(reader.result);
              };
              reader.onerror = reject;
            },
            'image/jpeg',
            quality
          );
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
    });
  };
  
  // États pour le nouveau groupe
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState([]);
  
  // États pour la gestion des membres du groupe
  const [showGroupMembersModal, setShowGroupMembersModal] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [groupMembers, setGroupMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [isGroupAdmin, setIsGroupAdmin] = useState(false);
  const [selectedMembersToAdd, setSelectedMembersToAdd] = useState([]);
  
  // État pour l'upload d'images
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef(null);
  
  // Ref pour éviter les appels multiples simultanés à loadMessages
  const loadingMessagesRef = useRef(false);

  // Charger les conversations au montage et quand userId change
  useEffect(() => {
    if (userId) {
      loadConversations();
      // Ne pas charger le profil automatiquement au démarrage
      // Le profil sera chargé uniquement quand l'utilisateur ouvre le modal de profil
    }
  }, [userId]);

  // Charger les messages quand une conversation est sélectionnée
  useEffect(() => {
    if (selectedConversationId && userId) {
      // Réinitialiser newChatRecipientId quand on sélectionne une conversation existante
      setNewChatRecipientId(null);
      
      // Charger les messages quand on ouvre une conversation
      // Les messages seront rechargés après envoi d'un nouveau message
      loadMessages(selectedConversationId);
      
      // ✅ Recharger les messages quand la fenêtre redevient active
      // Cela permet de voir les nouveaux messages si on revient sur l'onglet
      const handleVisibilityChange = () => {
        if (!document.hidden && selectedConversationId && userId) {
          // Fenêtre redevient active : recharger les messages une fois
          console.log('🔄 Fenêtre active : rechargement des messages');
          loadMessages(selectedConversationId);
        }
      };
      
      document.addEventListener('visibilitychange', handleVisibilityChange);
      
      // Si c'est un groupe, charger les membres et vérifier si l'utilisateur est admin
      const selectedConv = conversationsWithUsers.find(c => c && c.id === selectedConversationId);
      if (selectedConv && selectedConv.typeConversationId === 1) {
        // Charger les membres et vérifier le statut admin (logique backend)
        (async () => {
          await loadGroupMembers(selectedConversationId);
          await checkIfUserIsAdmin(selectedConversationId);
        })();
      } else {
        setGroupMembers([]);
        setIsGroupAdmin(false);
      }
      
      // Nettoyer le listener quand la conversation change ou le composant se démonte
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    } else if (!selectedConversationId) {
      // Si aucune conversation n'est sélectionnée, vider les messages
      setMessages([]);
      setGroupMembers([]);
      setIsGroupAdmin(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedConversationId, userId]);
  
  // Note: Logs de debug retirés pour production

  // Scroll automatique vers le bas quand de nouveaux messages sont ajoutés
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        const messagesContainer = document.getElementById('messages-container');
        if (messagesContainer) {
          messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
      }, 50);
    }
  }, [messages]);

  // Restaurer la dernière conversation sélectionnée après refresh (UX)
  useEffect(() => {
    if (!userId) return;
    if (selectedConversationId) return;
    if (!conversationsWithUsers || conversationsWithUsers.length === 0) return;

    const raw = sessionStorage.getItem('lastSelectedConversationId');
    const lastId = raw ? parseInt(raw, 10) : null;
    if (!lastId) return;

    const exists = conversationsWithUsers.some(c => c && c.id === lastId);
    if (exists) {
      setSelectedConversationId(lastId);
    } else {
      sessionStorage.removeItem('lastSelectedConversationId');
    }
  }, [userId, conversationsWithUsers, selectedConversationId]);

  // Charger toutes les conversations avec dernier message et nom interlocuteur
  const loadConversations = async () => {
    if (!userId) {
      console.log('⚠️ No userId available, skipping loadConversations');
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      console.log('🔄 Loading conversations for userId:', userId);
      
      // Utiliser getAll avec userId pour filtrer les conversations de l'utilisateur
      // Le backend enrichit automatiquement avec dernier message et nom interlocuteur
      const response = await Conversation.getAll(userId);
      
      console.log('📦 Response from getAll:', response);
      
      // Vérifier si la réponse contient des erreurs
      // Note: Le code 903 (DATA_EMPTY) n'est pas une erreur, c'est juste qu'il n'y a pas de conversations
      if (response.hasError === true) {
        // Vérifier si c'est juste une liste vide (code 903)
        if (response.status && response.status.code && response.status.code.toString() === '903') {
          console.log('ℹ️ No conversations found (code 903 - DATA_EMPTY)');
          setConversations([]);
          setConversationsWithUsers([]);
          return;
        }
        // Sinon, c'est une vraie erreur
        console.error('❌ Backend error:', response.status);
        setError(response.status?.message || 'Erreur lors du chargement des conversations');
        setConversations([]);
        setConversationsWithUsers([]);
        return;
      }
      
      if (response.items && response.items.length > 0) {
        console.log('✅ Found', response.items.length, 'conversations');
        console.log('📋 Conversations data:', response.items);
        
        // Le backend retourne déjà les conversations triées par lastMessageCreatedAt (plus récent en premier)
        // Plus besoin de trier côté frontend - logique métier déplacée vers le backend
        setConversations(response.items);
        setConversationsWithUsers(response.items); // Déjà enrichi et trié par le backend
        console.log('💾 State updated: conversationsWithUsers set to', response.items.length, 'items (déjà triées par le backend)');
      } else {
        console.log('ℹ️ No conversations found (empty array or no items)');
        console.log('📋 Response items:', response.items);
        setConversations([]);
        setConversationsWithUsers([]);
      }
    } catch (err) {
      console.error('❌ Error loading conversations:', err);
      
      // Message d'erreur plus explicite selon le type d'erreur
      let errorMessage = 'Erreur lors du chargement des conversations';
      if (err.message && err.message.includes('VITE_API_URL')) {
        errorMessage = 'Configuration manquante : Veuillez créer un fichier .env avec VITE_API_URL=http://localhost:8080';
      } else if (err.message && err.message.includes('Failed to fetch') || err.message && err.message.includes('ERR_CONNECTION_REFUSED')) {
        errorMessage = 'Impossible de se connecter au serveur. Vérifiez que le backend est démarré sur http://localhost:8080';
      } else {
        errorMessage = err.message || 'Erreur lors du chargement des conversations';
      }
      
      setError(errorMessage);
      setConversations([]);
      setConversationsWithUsers([]);
    } finally {
      setLoading(false);
    }
  };

  // Le backend enrichit déjà les conversations avec interlocutorName et lastMessageContent
  // Plus besoin de charger les utilisateurs séparément

  // Charger les messages d'une conversation
  // Le backend filtre automatiquement les messages supprimés (HistoriqueSuppressionMessage)
  const loadMessages = async (conversationId) => {
    if (!userId || !conversationId) {
      console.warn('⚠️ loadMessages: userId ou conversationId manquant', { userId, conversationId });
      return;
    }
    
    // Éviter les appels multiples simultanés
    if (loadingMessagesRef.current) {
      console.log('⚠️ loadMessages déjà en cours, skip');
      return;
    }
    
    try {
      loadingMessagesRef.current = true;
      setLoadingMessages(true);
      setError(null);
      
      console.log(`🔄 Chargement des messages pour conversationId: ${conversationId}, userId: ${userId}`);
      const response = await Message.getByConversationId(conversationId, userId);
      
      console.log('📥 Réponse complète du backend:', JSON.stringify(response, null, 2));
      
      // Vérifier si la réponse contient des erreurs
      if (response.hasError === true) {
        console.error('❌ Erreur dans la réponse:', response.status);
        setError(response.status?.message || 'Erreur lors du chargement des messages');
        setMessages([]);
        return;
      }
      
      // Vérifier si response.items existe et est un tableau avec des éléments
      const items = response.items;
      console.log(`📦 Messages reçus du backend: ${items ? items.length : 0} message(s)`);
      
      if (items && items.length > 0) {
        console.log('📋 Détails des messages reçus:', items.map(m => ({
          id: m.id,
          content: m.content?.substring(0, 50),
          createdAt: m.createdAt,
          createdBy: m.createdBy
        })));
      }
      
      if (items && Array.isArray(items) && items.length > 0) {
        // Trier les messages par date (les plus anciens en premier)
        // Parser les dates - le backend peut retourner soit "dd/MM/yyyy HH:mm" soit un timestamp ISO
        const parseDate = (dateStr) => {
          if (!dateStr) return new Date(0);
          try {
            // Essayer d'abord le format ISO (timestamp)
            if (dateStr.includes('T') || dateStr.includes('-')) {
              return new Date(dateStr);
            }
            // Sinon, essayer le format français "dd/MM/yyyy HH:mm"
            if (dateStr.includes('/')) {
              const parts = dateStr.split(' ');
              const datePart = parts[0]; // "dd/MM/yyyy"
              const timePart = parts[1] || '00:00'; // "HH:mm"
              const [day, month, year] = datePart.split('/');
              const [hours, minutes] = timePart.split(':');
              return new Date(
                parseInt(year, 10), 
                parseInt(month, 10) - 1, 
                parseInt(day, 10),
                parseInt(hours, 10) || 0,
                parseInt(minutes, 10) || 0
              );
            }
            return new Date(dateStr);
          } catch (e) {
            console.warn('⚠️ Erreur parsing date:', dateStr, e);
            return new Date(0);
          }
        };
        
        // Créer une copie du tableau avant de trier (sort modifie l'original)
        const sortedMessages = [...items].sort((a, b) => {
          const dateA = parseDate(a.createdAt);
          const dateB = parseDate(b.createdAt);
          return dateA.getTime() - dateB.getTime();
        });
        
        console.log(`✅ ${sortedMessages.length} message(s) triés et prêts à afficher`);
        console.log('📋 Messages triés (premiers et derniers):', {
          premier: sortedMessages[0] ? {
            id: sortedMessages[0].id,
            content: sortedMessages[0].content?.substring(0, 30),
            createdAt: sortedMessages[0].createdAt
          } : null,
          dernier: sortedMessages[sortedMessages.length - 1] ? {
            id: sortedMessages[sortedMessages.length - 1].id,
            content: sortedMessages[sortedMessages.length - 1].content?.substring(0, 30),
            createdAt: sortedMessages[sortedMessages.length - 1].createdAt
          } : null
        });
        
        setMessages(sortedMessages);
        
        // Scroll automatique vers le bas après le chargement des messages
        setTimeout(() => {
          const messagesContainer = document.getElementById('messages-container') || 
                                   document.querySelector('.overflow-y-auto');
          if (messagesContainer) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
            console.log('⬇️ Scroll automatique vers le bas');
          }
        }, 100);
      } else {
        console.warn('⚠️ Aucun message trouvé dans la réponse ou tableau vide');
        setMessages([]);
      }
    } catch (err) {
      setError(err.message || 'Erreur lors du chargement des messages');
      console.error('❌ Error loading messages:', err);
      setMessages([]);
    } finally {
      setLoadingMessages(false);
      loadingMessagesRef.current = false;
    }
  };

  // Envoyer un message (texte ou image)
  // Si conversationId est null et recipientId est présent, le backend créera automatiquement une conversation privée
  const handleSend = async () => {
    const hasImage = selectedImage !== null;
    const hasText = message.trim().length > 0;
    
    if ((!hasText && !hasImage) || !userId) return;
    if (!selectedConversationId && !newChatRecipientId) return;

    const messageContent = message.trim();
    
    // Si on envoie une image, on doit l'uploader d'abord
    if (hasImage) {
      setUploadingImage(true);
      try {
        // Convertir l'image en base64
        const base64Image = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            // Enlever le préfixe "data:image/...;base64,"
            const base64String = reader.result.split(',')[1];
            resolve(base64String);
          };
          reader.onerror = reject;
          reader.readAsDataURL(selectedImage);
        });

        // Envoyer l'image au backend
        const imageData = {
          content: messageContent || '', // Message optionnel avec l'image
          typeMessage: 2, // Type message image (à vérifier dans votre base de données)
          imgUrl: base64Image, // Envoyer l'image en base64
          ...(selectedConversationId ? { conversationId: selectedConversationId } : {}),
          ...(newChatRecipientId && !selectedConversationId ? { recipientId: newChatRecipientId } : {})
        };

        const imageResponse = await Message.create(imageData, userId);
        
        // Réinitialiser l'image
        setSelectedImage(null);
        setImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setMessage('');
        setUploadingImage(false);

        // Gérer la réponse comme pour un message texte
        if (imageResponse.hasError) {
          throw new Error(imageResponse.status?.message || 'Erreur lors de l\'envoi de l\'image');
        }

        // Continuer avec la logique de chargement des messages (même code que pour texte)
        const conversationIdToLoad = selectedConversationId || (imageResponse.items && imageResponse.items.length > 0 && imageResponse.items[0]?.conversationId);
        
        if (!selectedConversationId && newChatRecipientId && imageResponse.items && imageResponse.items.length > 0 && imageResponse.items[0]?.conversationId) {
          const newConversationId = imageResponse.items[0].conversationId;
          await loadConversations();
          await new Promise(resolve => setTimeout(resolve, 200));
          const conversationsResponse = await Conversation.getAll(userId);
          if (conversationsResponse.items && conversationsResponse.items.length > 0) {
            const newConversation = conversationsResponse.items.find(c => c && c.id === newConversationId);
            if (newConversation && newConversation.typeConversationId === 2) {
              setSelectedConversationId(newConversationId);
              setNewChatRecipientId(null);
              await new Promise(resolve => setTimeout(resolve, 500));
              loadingMessagesRef.current = false;
              await loadMessages(newConversationId);
              setTimeout(() => {
                const messagesContainer = document.getElementById('messages-container');
                if (messagesContainer) {
                  messagesContainer.scrollTop = messagesContainer.scrollHeight;
                }
              }, 600);
            }
          }
        } else if (conversationIdToLoad) {
          await loadConversations();
          await new Promise(resolve => setTimeout(resolve, 500));
          loadingMessagesRef.current = false;
          await loadMessages(conversationIdToLoad);
          await loadConversations();
          setTimeout(() => {
            const messagesContainer = document.getElementById('messages-container');
            if (messagesContainer) {
              messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
          }, 600);
        }
        return;
      } catch (err) {
        setUploadingImage(false);
        setError(err.message || 'Erreur lors de l\'envoi de l\'image');
        console.error('Error sending image:', err);
        showToast('Erreur lors de l\'envoi de l\'image', 'error');
        return;
      }
    }

    // Envoi d'un message texte normal
    setMessage(''); // Vider le champ immédiatement

    try {
      const messageData = {
        content: messageContent,
        typeMessage: 1, // Type message par défaut
        // Si on a un recipientId mais pas de conversationId, le backend créera la conversation
        ...(selectedConversationId ? { conversationId: selectedConversationId } : {}),
        ...(newChatRecipientId && !selectedConversationId ? { recipientId: newChatRecipientId } : {})
      };

      console.log('📤 Envoi du message avec data:', messageData);
      const response = await Message.create(messageData, userId);
      console.log('📥 Réponse du backend:', response);
      
      // Récupérer l'ID de la conversation (existante ou nouvellement créée)
      const conversationIdToLoad = selectedConversationId || (response.items && response.items.length > 0 && response.items[0]?.conversationId);
      console.log('🆔 conversationIdToLoad:', conversationIdToLoad);
      
      if (response.items && response.items.length > 0) {
        console.log('📋 Premier item de la réponse:', response.items[0]);
        console.log('🆔 conversationId dans le premier item:', response.items[0].conversationId);
      }
      
      // Si une nouvelle conversation a été créée (on avait un recipientId mais pas de conversationId)
      if (!selectedConversationId && newChatRecipientId && response.items && response.items.length > 0 && response.items[0]?.conversationId) {
        const newConversationId = response.items[0].conversationId;
        console.log('🆕 Nouvelle conversation créée avec ID:', newConversationId);
        console.log('📋 Vérification du type de conversation...');
        
        // Recharger les conversations pour obtenir les détails complets
        await loadConversations();
        
        // Attendre un peu pour que l'état soit mis à jour
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Trouver la conversation dans la liste pour vérifier son type
        // Utiliser une fonction pour récupérer les conversations à jour
        const checkConversation = async () => {
          const conversationsResponse = await Conversation.getAll(userId);
          if (conversationsResponse.items && conversationsResponse.items.length > 0) {
            const newConversation = conversationsResponse.items.find(c => c && c.id === newConversationId);
            if (newConversation) {
              console.log('📋 Nouvelle conversation trouvée:', {
                id: newConversation.id,
                typeConversationId: newConversation.typeConversationId,
                titre: newConversation.titre,
                typeConversationCode: newConversation.typeConversationCode
              });
              
              // Vérifier que c'est bien une conversation privée (type 2)
              if (newConversation.typeConversationId === 2) {
                // C'est bien une conversation privée, on peut l'utiliser
                console.log('✅ Conversation privée confirmée, sélection...');
                setSelectedConversationId(newConversationId);
                setNewChatRecipientId(null);
                
                // Attendre un peu pour que le backend ait bien enregistré le message
                await new Promise(resolve => setTimeout(resolve, 500));
                
                // Charger les messages de la nouvelle conversation
                loadingMessagesRef.current = false;
                await loadMessages(newConversationId);
                
                // Scroll automatique vers le bas pour voir le nouveau message
                setTimeout(() => {
                  const messagesContainer = document.getElementById('messages-container');
                  if (messagesContainer) {
                    messagesContainer.scrollTop = messagesContainer.scrollHeight;
                    console.log('⬇️ Scroll automatique pour nouvelle conversation privée');
                  }
                }, 600);
              } else {
                console.error('❌ ERREUR: La conversation créée n\'est pas privée! Type:', newConversation.typeConversationId);
                showToast('Erreur: La conversation retournée n\'est pas de type privée. Veuillez réessayer.', 'error');
                // Ne pas sélectionner cette conversation et réinitialiser
                setNewChatRecipientId(null);
                setSelectedConversationId(null);
              }
            } else {
              console.warn('⚠️ Nouvelle conversation non trouvée dans la liste');
              // Attendre un peu et réessayer une fois
              await new Promise(resolve => setTimeout(resolve, 500));
              const retryResponse = await Conversation.getAll(userId);
              const retryConversation = retryResponse.items?.find(c => c && c.id === newConversationId);
              if (retryConversation && retryConversation.typeConversationId === 2) {
                setSelectedConversationId(newConversationId);
                setNewChatRecipientId(null);
                loadingMessagesRef.current = false;
                await loadMessages(newConversationId);
              } else {
                showToast('Erreur: Impossible de trouver la nouvelle conversation', 'error');
                setNewChatRecipientId(null);
              }
            }
          }
        };
        
        await checkConversation();
      } else if (conversationIdToLoad) {
        // Conversation existante : recharger les conversations pour mettre celle-ci en haut
        await loadConversations();
        
        // Attendre un peu puis recharger les messages
        // (pour s'assurer que le backend a bien enregistré le message)
        console.log('🔄 Rechargement des messages pour conversation existante:', conversationIdToLoad);
        await new Promise(resolve => setTimeout(resolve, 500)); // Augmenter le délai pour laisser le temps au backend
        
        // Recharger les messages (tous les messages de User A et User B)
        // Réinitialiser le flag pour permettre le rechargement
        loadingMessagesRef.current = false;
        await loadMessages(conversationIdToLoad);
        
        // Recharger les conversations pour mettre à jour le dernier message dans la sidebar
        await loadConversations();
        
        // Scroll automatique vers le bas pour voir le nouveau message
        setTimeout(() => {
          const messagesContainer = document.getElementById('messages-container');
          if (messagesContainer) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
            console.log('⬇️ Scroll automatique après envoi de message');
          }
        }, 600);
      }
    } catch (err) {
      setError(err.message || 'Erreur lors de l\'envoi du message');
      console.error('Error sending message:', err);
      setMessage(messageContent); // Restaurer le message en cas d'erreur
    }
  };

  // Supprimer un message pour moi uniquement (soft delete - HistoriqueSuppressionMessage)
  const handleDeleteMessageForMe = async (messageId) => {
    if (!userId || !messageId) return;
    
    try {
      setDeletingMessageId(messageId);
      setShowDeleteMenu(null); // Fermer le menu
      await Message.delete({ id: messageId }, userId);
      
      // Recharger les messages pour mettre à jour l'affichage
      if (selectedConversationId) {
        await loadMessages(selectedConversationId);
        // Recharger aussi les conversations pour mettre à jour le lastMessageContent
        await loadConversations();
      }
      showToast('Message supprimé pour vous', 'success');
    } catch (err) {
      setError(err.message || 'Erreur lors de la suppression du message');
      console.error('Error deleting message:', err);
      showToast(err.message || 'Erreur lors de la suppression du message', 'error');
    } finally {
      setDeletingMessageId(null);
    }
  };

  // Supprimer un message pour tous (hard delete - admin uniquement dans groupes)
  const handleDeleteMessageForAll = async (messageId) => {
    if (!userId || !messageId) return;
    
    // Confirmation pour suppression pour tous
    if (!window.confirm('⚠️ Êtes-vous sûr de vouloir supprimer ce message pour tous les membres ?\n\nCette action est irréversible.')) {
      return;
    }
    
    try {
      setDeletingMessageId(messageId);
      setShowDeleteMenu(null); // Fermer le menu
      await Message.deleteForAll({ id: messageId }, userId);
      
      // Recharger les messages pour mettre à jour l'affichage
      if (selectedConversationId) {
        await loadMessages(selectedConversationId);
        await loadConversations();
      }
      showToast('Message supprimé pour tous', 'success');
    } catch (err) {
      setError(err.message || 'Erreur lors de la suppression du message');
      console.error('Error deleting message for all:', err);
      showToast(err.message || 'Erreur lors de la suppression du message', 'error');
    } finally {
      setDeletingMessageId(null);
    }
  };

  // Supprimer toutes les conversations pour l'utilisateur (soft delete)
  const handleDeleteAllConversations = async () => {
    if (!userId) return;
    
    if (!window.confirm('⚠️ Êtes-vous sûr de vouloir supprimer toutes vos conversations ?\n\nCette action est irréversible.')) {
      return;
    }
    
    try {
      await Conversation.deleteAllForUser(userId);
      showToast('Toutes les conversations ont été supprimées avec succès', 'success');
      // Recharger les conversations (sera vide maintenant)
      await loadConversations();
      setSelectedConversationId(null);
      setMessages([]);
    } catch (err) {
      showToast(err.message || 'Erreur lors de la suppression des conversations', 'error');
      console.error('Error deleting all conversations:', err);
    }
  };

  // Télécharger une conversation individuelle (Excel)
  // Exporter une conversation (Excel)
  // Le backend gère toute la logique, on appelle juste l'API
  const handleExportConversation = async (conversationId) => {
    if (!userId || !conversationId) return;
    
    try {
      setLoading(true);
      await ExportConversation.exportSingleConversation(conversationId, userId);
      showToast('✅ Export réussi ! Le fichier Excel est en cours de téléchargement.', 'success');
    } catch (err) {
      console.error('❌ Erreur export conversation:', err);
      showToast(err.message || 'Erreur lors de l\'export', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Exporter toutes les conversations (ZIP)
  // Le backend gère toute la logique, on appelle juste l'API
  const handleExportAllConversations = async () => {
    if (!userId) return;
    
    try {
      setLoading(true);
      await ExportConversation.exportAllForUser(userId);
      showToast('✅ Export réussi ! Le fichier ZIP est en cours de téléchargement.', 'success');
    } catch (err) {
      console.error('❌ Erreur export toutes conversations:', err);
      showToast(err.message || 'Erreur lors de l\'export', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Mettre à jour toutes les conversations d'un utilisateur
  const handleUpdateAllConversations = async () => {
    if (!userId) return;
    
    const newTitre = window.prompt('Entrez le nouveau titre pour toutes vos conversations de groupe:');
    if (!newTitre || !newTitre.trim()) {
      return;
    }
    
    try {
      const response = await Conversation.updateAllForUser(userId, newTitre.trim());
      if (response.hasError) {
        throw new Error(response.status?.message || 'Erreur lors de la mise à jour');
      }
      showToast('Toutes les conversations ont été mises à jour avec succès', 'success');
      // Recharger les conversations pour voir les changements
      await loadConversations();
    } catch (err) {
      showToast(err.message || 'Erreur lors de la mise à jour des conversations', 'error');
      console.error('Error updating all conversations:', err);
    }
  };

  // Déconnexion
  const handleLogout = () => {
    logout();
    window.location.reload();
  };

  // Charger le profil utilisateur actuel (utilise AuthContext)
  const loadCurrentUserProfile = async () => {
    if (!userId) return;
    
    const user = await loadUserProfile(userId);
    if (user) {
      // Pré-remplir le formulaire avec les données du profil
      setProfileForm({
        nom: user.nom || '',
        prenoms: user.prenoms || '',
        email: user.email || ''
      });
      setProfileError(null);
    } else {
      setProfileError('Impossible de charger le profil');
    }
  };

  // Charger les informations utilisateur quand le modal s'ouvre
  useEffect(() => {
    if (showProfileModal && userId) {
      // Réinitialiser complètement les champs pour éviter d'afficher d'anciennes données
      setProfileForm({ nom: '', prenoms: '', email: '' });
      setProfilePhotoPreview(null);
      setProfileError(null);
      
      // Charger les informations utilisateur depuis le backend
      const loadUserInfo = async () => {
        try {
          // S'assurer que userId est un nombre
          const userIdNumber = Number(userId);
          console.log('🔍 Chargement du profil pour userId:', userId, '(type:', typeof userId, ', converti:', userIdNumber, ')');
          
          if (isNaN(userIdNumber) || userIdNumber <= 0) {
            console.error('❌ userId invalide:', userId);
            setProfileError('ID utilisateur invalide');
            return;
          }
          
          const response = await CreateUser.getById(userIdNumber);
          console.log('📦 Réponse getById complète:', JSON.stringify(response, null, 2));
          
          if (response.hasError) {
            console.error('❌ Erreur dans la réponse:', response.status);
            setProfileError(response.status?.message || 'Erreur lors du chargement du profil');
            return;
          }
          
          if (response.items && response.items.length > 0) {
            const user = response.items[0];
            console.log('✅ Utilisateur récupéré depuis backend:', {
              id: user.id,
              nom: user.nom,
              prenoms: user.prenoms,
              email: user.email,
              photoUrl: user.photoUrl
            });
            
            // Pré-remplir le formulaire avec les données récupérées
            setProfileForm({
              nom: user.nom || '',
              prenoms: user.prenoms || '',
              email: user.email || ''
            });
            
            // Initialiser la photo de profil si elle existe
            if (user.photoUrl) {
              // Si c'est une URL, construire l'URL complète
              const photoUrl = user.photoUrl.startsWith('/') 
                ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${user.photoUrl}`
                : user.photoUrl;
              setProfilePhotoPreview(photoUrl);
            } else {
              setProfilePhotoPreview(null);
            }
            setProfileError(null);
          } else {
            console.warn('⚠️ Aucun utilisateur trouvé dans la réponse');
            setProfileError('Aucun utilisateur trouvé');
          }
        } catch (err) {
          console.error('❌ Erreur lors du chargement du profil:', err);
          setProfileError(err.message || 'Erreur lors du chargement du profil');
        }
      };
      
      loadUserInfo();
    } else {
      console.warn('⚠️ Modal profil ouvert mais userId manquant:', { showProfileModal, userId });
    }
  }, [showProfileModal, userId]);

  // Gérer la sélection et l'upload automatique de la photo de profil (comme WhatsApp)
  const handleProfilePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Vérifier que c'est une image
    if (!file.type.startsWith('image/')) {
      setProfileError('Veuillez sélectionner un fichier image');
      return;
    }

    // Vérifier la taille (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setProfileError('L\'image ne doit pas dépasser 5MB');
      return;
    }

    setUploadingPhoto(true);
    setProfileError(null);

    try {
      // Redimensionner et compresser l'image avant l'upload
      const resizedBase64 = await resizeImage(file, 800, 800, 0.85);
      
      // Afficher immédiatement la preview
      setProfilePhotoPreview(resizedBase64);

      // Uploader automatiquement la photo (comme WhatsApp)
      const response = await CreateUser.uploadPhoto(userId, resizedBase64);

      if (response.hasError) {
        const errorMessage = response.status?.message || 'Erreur lors de l\'upload de la photo';
        setProfileError(errorMessage);
        // Revenir à l'ancienne photo en cas d'erreur (utiliser profilePhotoPreview au lieu de currentUser)
        // Si profilePhotoPreview était déjà défini avant l'upload, on le garde
        // Sinon, on le réinitialise à null
        // Note: Ne pas utiliser currentUser car il peut contenir d'anciennes données
        throw new Error(errorMessage);
      }

      // Mettre à jour le contexte avec les nouvelles données
      if (response.items && response.items.length > 0) {
        const updatedUser = response.items[0];
        updateUserProfile(updatedUser);
        
        // Mettre à jour la preview avec l'URL retournée par le backend
        if (updatedUser.photoUrl) {
          const photoUrl = updatedUser.photoUrl.startsWith('/') 
            ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${updatedUser.photoUrl}`
            : updatedUser.photoUrl;
          setProfilePhotoPreview(photoUrl);
        }
        
        showToast('Photo de profil mise à jour avec succès', 'success');
      } else {
        // Recharger le profil
        await loadUserProfile(userId);
        showToast('Photo de profil mise à jour avec succès', 'success');
      }
    } catch (err) {
      console.error('❌ Erreur lors de l\'upload de la photo:', err);
      showToast(err.message || 'Erreur lors de l\'upload de la photo', 'error');
    } finally {
      setUploadingPhoto(false);
      // Réinitialiser l'input pour permettre de sélectionner à nouveau le même fichier
      if (profilePhotoInputRef.current) {
        profilePhotoInputRef.current.value = '';
      }
    }
  };

  // Sauvegarder le profil utilisateur (validation métier dans le backend)
  const handleSaveProfile = async () => {
    if (!userId) {
      setProfileError('Vous devez être connecté pour modifier votre profil');
      return;
    }
    
    // La validation métier (nom, prenoms, email obligatoires, format email) est gérée par le backend
    // Le frontend envoie simplement les données et affiche les erreurs retournées par le backend
    setProfileError(null);
    setSavingProfile(true);
    
    try {
      const response = await CreateUser.update({
        id: userId,
        nom: profileForm.nom.trim(),
        prenoms: profileForm.prenoms.trim(),
        email: profileForm.email.trim().toLowerCase()
      });
      
      if (response.hasError) {
        // Le backend retourne les erreurs de validation métier
        const errorMessage = response.status?.message || 'Erreur lors de la sauvegarde';
        setProfileError(errorMessage);
        throw new Error(errorMessage);
      }
      
      // Mettre à jour le contexte avec les nouvelles données
      if (response.items && response.items.length > 0) {
        const updatedUser = response.items[0];
        updateUserProfile(updatedUser);
      } else {
        // Si le backend ne retourne pas l'utilisateur, recharger le profil
        await loadUserProfile(userId);
      }
      
      // Fermer le modal après succès
      setShowProfileModal(false);
      setProfileError(null);
      
      // Message de succès
      showToast('Profil mis à jour avec succès', 'success');
    } catch (err) {
      console.error('❌ Erreur lors de la sauvegarde du profil:', err);
      setProfileError(err.message || 'Erreur lors de la sauvegarde du profil');
    } finally {
      setSavingProfile(false);
    }
  };

  // Créer un nouveau groupe (validation métier dans le backend)
  const handleCreateGroup = async () => {
    if (!userId) {
      showToast('Vous devez être connecté pour créer un groupe', 'error');
      return;
    }
    
    // La validation métier (titre obligatoire pour groupe, au moins un membre) est gérée par le backend
    // Le frontend envoie simplement les données et affiche les erreurs retournées par le backend
    try {
      const response = await Conversation.create({
        titre: groupTitle.trim(),
        typeConversationId: 1, // Type groupe
        memberIds: selectedGroupMembers // Les membres à ajouter (le créateur est ajouté automatiquement)
      }, userId);
      
      if (response.hasError) {
        // Le backend retourne les erreurs de validation métier
        const errorMessage = response.status?.message || 'Erreur lors de la création du groupe';
        showToast(errorMessage, 'error');
        throw new Error(errorMessage);
      }
      
      if (response.items && response.items.length > 0) {
        const newGroupId = response.items[0].id;
        showToast('Groupe créé avec succès', 'success');
        setShowNewGroupModal(false);
        setGroupTitle('');
        setSelectedGroupMembers([]);
        
        // Recharger les conversations et sélectionner le nouveau groupe
        await loadConversations();
        setSelectedConversationId(newGroupId);
        await loadMessages(newGroupId);
      }
    } catch (err) {
      console.error('❌ Erreur lors de la création du groupe:', err);
      showToast(err.message || 'Erreur lors de la création du groupe', 'error');
    }
  };

  // Toggle sélection membre pour groupe
  const toggleGroupMember = (memberId) => {
    setSelectedGroupMembers(prev => 
      prev.includes(memberId) 
        ? prev.filter(id => id !== memberId)
        : [...prev, memberId]
    );
  };

  // Charger la liste des utilisateurs disponibles pour créer une conversation (logique backend)
  const loadAvailableUsers = async (conversationId = null) => {
    if (!userId) {
      console.warn('⚠️ loadAvailableUsers: userId manquant');
      return;
    }
    
    try {
      setLoadingUsers(true);
      console.log('🔄 Chargement des utilisateurs disponibles pour userId:', userId, conversationId ? `(conversation: ${conversationId})` : '(nouvelle conversation)');
      
      // Utiliser le nouvel endpoint backend qui exclut automatiquement l'utilisateur connecté
      // et les membres existants si conversationId est fourni
      const response = await CreateUser.getAvailableUsersForConversation(userId, conversationId);
      
      if (response.hasError) {
        console.error('❌ Erreur dans la réponse:', response.status);
        setError(response.status?.message || 'Erreur lors du chargement des utilisateurs');
        setAvailableUsers([]);
        return;
      }
      
      // Le backend retourne déjà les utilisateurs filtrés (excluant l'utilisateur connecté et les membres existants)
      if (response.items && response.items.length > 0) {
        setAvailableUsers(response.items);
        console.log('✅ Utilisateurs disponibles chargés:', response.items.length, 'utilisateur(s) (filtrés par le backend)');
      } else {
        console.log('ℹ️ Aucun utilisateur disponible');
        setAvailableUsers([]);
      }
    } catch (err) {
      console.error('❌ Erreur lors du chargement des utilisateurs:', err);
      setError(err.message || 'Erreur lors du chargement des utilisateurs');
      setAvailableUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  };

  // Sélectionner un utilisateur pour créer une conversation
  const handleSelectUser = async (selectedUserId) => {
    if (!userId || !selectedUserId) {
      console.warn('⚠️ handleSelectUser: userId ou selectedUserId manquant');
      return;
    }
    
    console.log('👤 Utilisateur sélectionné:', selectedUserId);
    
    try {
      // Créer automatiquement une conversation privée entre l'utilisateur connecté et l'utilisateur sélectionné
      // Le backend vérifiera si une conversation privée existe déjà entre ces deux utilisateurs
      // Si elle existe, elle sera retournée, sinon une nouvelle sera créée
      
      // Créer un message vide pour déclencher la création de la conversation privée
      // Le backend créera automatiquement la conversation si elle n'existe pas
      const messageData = {
        content: '', // Message vide pour créer la conversation
        typeMessage: 1,
        recipientId: selectedUserId // Pas de conversationId, le backend créera la conversation
      };
      
      console.log('📤 Création automatique de la conversation privée...');
      const response = await Message.create(messageData, userId);
      console.log('📥 Réponse création conversation:', response);
      
      if (response.hasError) {
        console.error('❌ Erreur lors de la création de la conversation:', response.status);
        showToast('Erreur lors de la création de la conversation', 'error');
        return;
      }
      
      // Récupérer l'ID de la conversation créée ou existante
      if (response.items && response.items.length > 0 && response.items[0]?.conversationId) {
        const conversationId = response.items[0].conversationId;
        console.log('✅ Conversation trouvée/créée avec ID:', conversationId);
        
        // Vérifier que c'est bien une conversation privée
        await loadConversations();
        await new Promise(resolve => setTimeout(resolve, 200));
        
        const conversationsResponse = await Conversation.getAll(userId);
        const conversation = conversationsResponse.items?.find(c => c && c.id === conversationId);
        
        if (conversation && conversation.typeConversationId === 2) {
          // C'est bien une conversation privée
          setSelectedConversationId(conversationId);
          setNewChatRecipientId(null);
          setShowNewChatModal(false);
          setSearchUserQuery('');
          
          // Charger les messages de la conversation
          loadingMessagesRef.current = false;
          await loadMessages(conversationId);
          
          showToast('Conversation créée avec succès', 'success');
        } else {
          console.error('❌ La conversation créée n\'est pas privée!');
          showToast('Erreur: La conversation créée n\'est pas de type privée', 'error');
        }
      } else {
        console.warn('⚠️ Aucune conversation retournée dans la réponse');
        showToast('Erreur: Impossible de créer la conversation', 'error');
      }
    } catch (err) {
      console.error('❌ Erreur lors de la sélection de l\'utilisateur:', err);
      showToast('Erreur lors de la création de la conversation', 'error');
    }
  };

  // Obtenir le nom de l'utilisateur sélectionné pour nouvelle conversation
  const getSelectedUserName = () => {
    if (newChatRecipientId && availableUsers.length > 0) {
      const user = availableUsers.find(u => u.id === newChatRecipientId);
      if (user) {
        return `${user.prenoms || ''} ${user.nom || ''}`.trim() || user.email;
      }
    }
    return 'Nouvelle conversation';
  };

  // Charger les membres actifs d'un groupe (logique backend)
  const loadGroupMembers = async (conversationId) => {
    if (!userId || !conversationId) {
      console.warn('⚠️ loadGroupMembers: userId ou conversationId manquant', { userId, conversationId });
      setGroupMembers([]);
      return;
    }
    
    try {
      setLoadingMembers(true);
      console.log('🔄 Chargement des membres actifs pour conversationId:', conversationId);
      
      // Utiliser le nouvel endpoint backend qui filtre automatiquement les membres actifs
      const response = await ConversationUser.getActiveMembers(conversationId, userId);
      
      if (response.hasError) {
        console.error('❌ Erreur lors du chargement des membres:', response.status);
        setGroupMembers([]);
        return;
      }
      
      // Le backend retourne déjà uniquement les membres actifs (filtrés par isDeleted=false et hasLeft=false)
      if (response.items && response.items.length > 0) {
        console.log('✅ Membres actifs reçus du backend:', response.items.length);
        setGroupMembers(response.items);
      } else {
        console.log('ℹ️ Aucun membre actif trouvé pour cette conversation');
        setGroupMembers([]);
      }
    } catch (err) {
      console.error('❌ Erreur lors du chargement des membres:', err);
      setGroupMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  };

  // Vérifier si l'utilisateur est admin du groupe (logique backend)
  const checkIfUserIsAdmin = async (conversationId) => {
    if (!userId || !conversationId) {
      setIsGroupAdmin(false);
      return;
    }
    
    try {
      // Utiliser le nouvel endpoint backend pour vérifier si l'utilisateur est admin
      const response = await ConversationUser.isUserAdmin(conversationId, userId);
      
      if (response.hasError) {
        console.error('❌ Erreur lors de la vérification admin:', response.status);
        setIsGroupAdmin(false);
        return;
      }
      
      // Le backend retourne un boolean dans response.items[0]
      const isAdmin = response.items && response.items.length > 0 ? response.items[0] : false;
      setIsGroupAdmin(isAdmin);
      console.log('✅ Vérification admin:', isAdmin);
    } catch (err) {
      console.error('❌ Erreur lors de la vérification admin:', err);
      setIsGroupAdmin(false);
    }
  };

  // Quitter un groupe
  const handleLeaveGroup = async () => {
    if (!userId || !selectedConversationId) return;
    
    const selectedConv = conversationsWithUsers.find(c => c && c.id === selectedConversationId);
    if (!selectedConv || selectedConv.typeConversationId !== 1) {
      showToast('Cette fonctionnalité est uniquement disponible pour les groupes', 'error');
      return;
    }
    
    // ✅ Validation : Messages différents selon si admin ou membre
    let confirmMessage;
    if (isGroupAdmin) {
      // Admin : avertissement spécial avec transfert automatique
      confirmMessage = '⚠️ Êtes-vous sûr de vouloir quitter ce groupe ?\n\nEn tant qu\'admin, le rôle sera automatiquement transféré à un autre membre si possible.\n\nVous ne recevrez plus les messages de ce groupe.';
    } else {
      // Membre normal : avertissement sur les 2 quittés max
      confirmMessage = '⚠️ Êtes-vous sûr de vouloir quitter ce groupe ?\n\nVous ne recevrez plus les messages de ce groupe.\n\nVous pourrez être réajouté une fois, mais si vous quittez une 2ème fois, vous ne pourrez plus être réajouté.';
    }
    
    if (!window.confirm(confirmMessage)) {
      return;
    }
    
    try {
      const response = await ConversationUser.leave(selectedConversationId, userId);
      
      if (response.hasError) {
        throw new Error(response.status?.message || 'Erreur lors de la sortie du groupe');
      }
      
      showToast('Vous avez quitté le groupe avec succès', 'success');
      
      // Recharger les conversations et désélectionner la conversation
      await loadConversations();
      setSelectedConversationId(null);
      setMessages([]);
      setGroupMembers([]);
      setIsGroupAdmin(false);
    } catch (err) {
      showToast(err.message || 'Erreur lors de la sortie du groupe', 'error');
      console.error('Error leaving group:', err);
    }
  };

  // Supprimer un membre du groupe (admin uniquement)
  const handleRemoveMemberFromGroup = async (memberUserId, memberName) => {
    if (!userId || !selectedConversationId || !memberUserId) return;
    
    if (!isGroupAdmin) {
      showToast('Seul l\'admin peut supprimer un membre du groupe', 'error');
      return;
    }
    
    if (!window.confirm(`⚠️ Êtes-vous sûr de vouloir supprimer ${memberName} du groupe ?\n\nCet utilisateur ne pourra plus être réajouté au groupe.`)) {
      return;
    }
    
    try {
      const response = await ConversationUser.removeMember(selectedConversationId, memberUserId, userId);
      
      if (response.hasError) {
        throw new Error(response.status?.message || 'Erreur lors de la suppression du membre');
      }
      
      showToast(`${memberName} a été supprimé du groupe`, 'success');
      
      // Recharger les membres et les conversations
      await loadGroupMembers(selectedConversationId);
      await loadConversations();
    } catch (err) {
      showToast(err.message || 'Erreur lors de la suppression du membre', 'error');
      console.error('Error removing member:', err);
    }
  };

  // Ajouter des membres au groupe
  const handleAddMembersToGroup = async () => {
    if (!userId || !selectedConversationId || selectedMembersToAdd.length === 0) {
      console.warn('⚠️ Impossible d\'ajouter des membres:', { userId, selectedConversationId, membersCount: selectedMembersToAdd.length });
      return;
    }
    
    if (!isGroupAdmin) {
      showToast('Seul l\'admin peut ajouter des membres au groupe', 'error');
      return;
    }
    
    try {
      // Préparer les données pour chaque membre à ajouter
      const membersData = selectedMembersToAdd.map(memberId => {
        const data = {
          conversationId: Number(selectedConversationId), // S'assurer que c'est un nombre
          userId: Number(memberId) // S'assurer que c'est un nombre
        };
        console.log('📤 Préparation membre:', data);
        return data;
      });
      
      console.log('📤 Ajout de membres - conversationId:', selectedConversationId, ', membres:', membersData);
      
      const response = await ConversationUser.addUserToConversation(membersData, userId);
      
      console.log('📦 Réponse ajout membres:', response);
      
      if (response.hasError) {
        const errorMessage = response.status?.message || response.status?.statusMessage || 'Erreur lors de l\'ajout des membres';
        console.error('❌ Erreur backend:', response.status);
        
        // ✅ Notification spécifique si l'utilisateur existe déjà
        if (errorMessage.includes('déjà membre') || errorMessage.includes('déjà membre de ce groupe')) {
          showToast(errorMessage, 'warning'); // Toast warning (jaune) au lieu d'erreur
        } else {
          throw new Error(errorMessage);
        }
        return; // Ne pas continuer si erreur
      }
      
      showToast(`${selectedMembersToAdd.length} membre(s) ajouté(s) au groupe avec succès`, 'success');
      
      // Recharger les membres et les conversations
      await loadGroupMembers(selectedConversationId);
      await loadConversations();
      
      // Fermer le modal et réinitialiser
      setShowAddMemberModal(false);
      setSelectedMembersToAdd([]);
      setSearchUserQuery('');
    } catch (err) {
      console.error('❌ Erreur ajout membres:', err);
      const errorMessage = err.message || 'Erreur lors de l\'ajout des membres';
      showToast(errorMessage, 'error');
    }
  };

  // Formater la date pour l'affichage
  // Le backend retourne les dates au format français "dd/MM/yyyy" ou "dd/MM/yyyy HH:mm"
  const formatTime = (dateString) => {
    if (!dateString) return '';
    try {
      let date;
      
      // Parser le format français "dd/MM/yyyy HH:mm" ou "dd/MM/yyyy"
      if (dateString.includes('/')) {
        // Format français: "dd/MM/yyyy HH:mm" ou "dd/MM/yyyy"
        const parts = dateString.split(' ');
        const datePart = parts[0]; // "dd/MM/yyyy"
        const timePart = parts[1] || '00:00'; // "HH:mm" ou "00:00" par défaut
        
        const [day, month, year] = datePart.split('/');
        const [hours, minutes] = timePart.split(':');
        
        // Créer une date au format ISO pour JavaScript
        date = new Date(
          parseInt(year, 10),
          parseInt(month, 10) - 1, // Les mois commencent à 0 en JavaScript
          parseInt(day, 10),
          parseInt(hours || 0, 10),
          parseInt(minutes || 0, 10)
        );
      } else {
        // Format ISO standard
        date = new Date(dateString);
      }
      
      // Vérifier que la date est valide
      if (isNaN(date.getTime())) {
        console.warn('Date invalide:', dateString);
        return '';
      }
      
      const hours = date.getHours().toString().padStart(2, '0');
      const minutes = date.getMinutes().toString().padStart(2, '0');
      return `${hours}:${minutes}`;
    } catch (e) {
      console.warn('Erreur lors du formatage de la date:', dateString, e);
      return '';
    }
  };

  // Fermer le menu de suppression quand on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showDeleteMenu !== null && !e.target.closest('.relative')) {
        setShowDeleteMenu(null);
      }
    };
    if (showDeleteMenu !== null) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showDeleteMenu]);

  // Obtenir la conversation sélectionnée
  const selectedConversation = conversationsWithUsers.find(c => c && c.id === selectedConversationId);
  
  // Debug: Log du state pour vérifier
  useEffect(() => {
    console.log('🔍 State check - conversationsWithUsers:', conversationsWithUsers);
    console.log('🔍 State check - conversationsWithUsers type:', typeof conversationsWithUsers, Array.isArray(conversationsWithUsers));
    console.log('🔍 State check - conversationsWithUsers.length:', conversationsWithUsers?.length);
    console.log('🔍 State check - selectedConversationId:', selectedConversationId);
    console.log('🔍 State check - userId:', userId);
    console.log('🔍 State check - selectedConversation:', selectedConversation);
  }, [conversationsWithUsers, selectedConversationId, userId, selectedConversation]);
  
  // Utiliser les données enrichies par le backend (interlocutorName, lastMessageContent)
  const getDisplayName = (conv) => {
    if (conv.interlocutorName) {
      return conv.interlocutorName;
    }
    if (conv.titre) {
      return conv.titre;
    }
    return 'Conversation';
  };

  const getLastMessagePreview = (conv) => {
    if (conv.lastMessageContent) {
      return conv.lastMessageContent;
    }
    return 'Aucun message';
  };

  return (
    <>
      {/* Toast Notification */}
      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, show: false })}
      />
      
      <div
        className="flex h-screen bg-[#020617] animate-fade-in"
        onClick={() => {
          setShowMenu(false);
          setShowChatMenu(false);
        }}
      >

      {/* SIDEBAR */}
      <div
        className={`${showSidebar ? 'w-full md:w-96' : 'w-0'}
        transition-all duration-300 border-r border-white/10 flex flex-col bg-black/20 backdrop-blur-xl
        ${showSidebar ? '' : 'hidden md:flex'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-white/10">
          <div className="flex justify-between items-center mb-4">
            <h1 className="text-xl font-bold text-white">Messages</h1>

            {/* MENU 3 POINTS */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-2 hover:bg-white/10 rounded-full transition-all duration-300 hover:scale-110 active:scale-95 hover:shadow-md"
              >
                <MoreVertical className="text-white w-5 h-5" />
              </button>

              {showMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden animate-slide-up">
                  <MenuItem 
                    icon={<User size={16} />} 
                    label="Profil" 
                    onClick={() => {
                      setShowMenu(false);
                      loadCurrentUserProfile();
                      setShowProfileModal(true);
                    }}
                  />
                  <MenuItem
                    icon={<Settings size={16} />}
                    label="Paramètres"
                    onClick={() => {
                      setShowMenu(false);
                      setShowSettingsModal(true);
                    }}
                  />
                  <MenuItem 
                    icon={<Users size={16} />} 
                    label="Nouveau groupe" 
                    onClick={() => {
                      setShowMenu(false);
                      loadAvailableUsers(null); // null = nouvelle conversation
                      setShowNewGroupModal(true);
                    }}
                  />
                  <MenuItem icon={<Bell size={16} />} label="Notifications" />
                  
                  <div className="border-t border-white/10 my-1" />
                  
                  <MenuItem 
                    icon={<Download size={16} />} 
                    label="Exporter toutes les conversations" 
                    onClick={() => {
                      setShowMenu(false);
                      handleExportAllConversations();
                    }}
                  />
                  <MenuItem 
                    icon={<Trash2 size={16} />} 
                    label="Supprimer toutes les conversations" 
                    danger
                    onClick={() => {
                      setShowMenu(false);
                      handleDeleteAllConversations();
                    }}
                  />
                  <MenuItem 
                    icon={<Settings size={16} />} 
                    label="Mettre à jour toutes les conversations" 
                    onClick={() => {
                      setShowMenu(false);
                      handleUpdateAllConversations();
                    }}
                  />

                  <div className="border-t border-white/10 my-1" />

                  <MenuItem
                    icon={<LogOut size={16} />}
                    label="Déconnexion"
                    onClick={handleLogout}
                    danger
                  />
                </div>
              )}
            </div>
          </div>

          {/* Boutons de filtrage : Toutes / Groupes */}
          <div className="flex gap-2 mb-3 px-2">
            <button
              onClick={() => setConversationFilter('all')}
              className={`flex-1 px-4 py-2 rounded-lg transition-all duration-200 font-medium text-sm ${
                conversationFilter === 'all'
                  ? 'bg-[#2563EB] text-white shadow-lg shadow-[#2563EB]/30'
                  : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
              }`}
            >
              Toutes
            </button>
            <button
              onClick={() => setConversationFilter('groups')}
              className={`flex-1 px-4 py-2 rounded-lg transition-all duration-200 font-medium text-sm flex items-center justify-center gap-2 ${
                conversationFilter === 'groups'
                  ? 'bg-[#2563EB] text-white shadow-lg shadow-[#2563EB]/30'
                  : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              Groupes
            </button>
          </div>

          <div className="relative flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 w-4 h-4 transition-colors duration-200" />
              <input
                type="text"
                value={searchConversationQuery}
                onChange={(e) => setSearchConversationQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 bg-white/5 text-white rounded-lg border border-white/10 placeholder-white/40 focus:outline-none focus:border-[#2563EB]/50 focus:ring-2 focus:ring-[#2563EB]/20 transition-all duration-200"
                placeholder="Rechercher une conversation..."
              />
            </div>
            <button
              onClick={async () => {
                console.log('➕ Bouton + cliqué, ouverture du modal');
                setShowNewChatModal(true);
                // Charger les utilisateurs disponibles (null = nouvelle conversation)
                await loadAvailableUsers(null);
                console.log('✅ Utilisateurs chargés, modal ouvert');
              }}
              className="p-2.5 bg-[#2563EB] hover:bg-[#1d4ed8] rounded-lg transition-all duration-300 text-white flex items-center justify-center shadow-md hover:shadow-lg hover:shadow-[#2563EB]/30 hover:scale-110 active:scale-95 transform-gpu"
              title="Nouvelle conversation"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
              {loading ? (
            <div className="p-4 text-center text-white/60 animate-pulse">
              <div className="inline-block w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin mb-2"></div>
              <p>Chargement...</p>
            </div>
          ) : error ? (
            <div className="p-4 text-center">
              <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4 text-red-300 text-sm">
                <p className="font-semibold mb-2">⚠️ Erreur de connexion</p>
                <p className="text-xs text-red-400/80">{error}</p>
                {error.includes('VITE_API_URL') && (
                  <div className="mt-3 text-xs text-red-300/70 bg-red-500/10 p-2 rounded">
                    <p className="font-semibold mb-1">Solution :</p>
                    <p>Créez un fichier <code className="bg-black/30 px-1 rounded">.env</code> à la racine du dossier <code className="bg-black/30 px-1 rounded">chatbot</code> avec :</p>
                    <code className="block mt-1 bg-black/40 p-1 rounded text-left">VITE_API_URL=http://localhost:8080</code>
                  </div>
                )}
                {error.includes('ERR_CONNECTION_REFUSED') && (
                  <div className="mt-3 text-xs text-red-300/70 bg-red-500/10 p-2 rounded">
                    <p className="font-semibold mb-1">Solution :</p>
                    <p>Vérifiez que le backend Spring Boot est démarré sur le port 8080</p>
                  </div>
                )}
              </div>
            </div>
          ) : !userId ? (
            <div className="p-4 text-center text-white/60">Chargement de votre profil...</div>
          ) : !Array.isArray(conversationsWithUsers) || conversationsWithUsers.length === 0 ? (
            <div className="p-4 text-center text-white/60">
              <div className="bg-white/5 rounded-lg p-6 border border-white/10">
                <p className="mb-2 text-lg font-semibold">Aucune conversation</p>
                <p className="text-sm text-white/50 mb-4">
                  Vous n'avez pas encore de conversations.
                </p>
                {/* <div className="text-xs text-white/40 space-y-2 text-left bg-black/20 p-4 rounded">
                  <p className="font-semibold text-white/60 mb-2">💡 Pour créer une conversation :</p>
                  <p className="mb-1">La conversation est créée automatiquement lorsque vous envoyez votre premier message à un autre utilisateur.</p>
                  <p className="text-white/30 italic mt-3">
                    Pour tester, utilisez Postman pour envoyer un message avec <code className="bg-black/40 px-1 rounded">recipientId</code>
                  </p>
                </div> */}
              </div>
            </div>
          ) : (
            (() => {
              // Étape 1 : Filtrer par type (Toutes ou Groupes uniquement)
              let conversationsToShow = conversationsWithUsers;
              if (conversationFilter === 'groups') {
                conversationsToShow = conversationsWithUsers.filter(conv => conv.typeConversationId === 1);
              }
              
              // Étape 2 : Filtrer selon la recherche textuelle
              const filteredConversations = searchConversationQuery.trim() === '' 
                ? conversationsToShow 
                : conversationsToShow.filter((conv) => {
                    const displayName = getDisplayName(conv).toLowerCase();
                    const searchLower = searchConversationQuery.toLowerCase();
                    return displayName.includes(searchLower) || 
                           (conv.lastMessageContent && conv.lastMessageContent.toLowerCase().includes(searchLower));
                  });
              
              // Message si aucun résultat selon le filtre
              if (filteredConversations.length === 0) {
                if (searchConversationQuery.trim() !== '') {
                  return (
                    <div key="no-results" className="p-4 text-center text-white/60">
                      <p>Aucune conversation trouvée pour "{searchConversationQuery}"</p>
                    </div>
                  );
                } else if (conversationFilter === 'groups') {
                  return (
                    <div key="no-groups" className="p-4 text-center text-white/60">
                      <div className="bg-white/5 rounded-lg p-6 border border-white/10">
                        <Users className="w-12 h-12 mx-auto mb-3 text-white/40" />
                        <p className="mb-2 text-lg font-semibold">Aucun groupe</p>
                        <p className="text-sm text-white/50">
                          Vous n'avez pas encore de groupes. Créez un groupe pour commencer à collaborer !
                        </p>
                      </div>
                    </div>
                  );
                }
              }
              
              return filteredConversations.map((conv, index) => {
                const isSelected = selectedConversationId === conv.id;
                const displayName = getDisplayName(conv);
                const lastMessage = getLastMessagePreview(conv);
                const lastMessageTime = conv.lastMessageCreatedAt ? formatTime(conv.lastMessageCreatedAt) : null;
                
                return (
                <div
                  key={conv.id}
                  onClick={() => {
                    setSelectedConversationId(conv.id);
                    setNewChatRecipientId(null); // Réinitialiser si on sélectionne une conversation existante
                    sessionStorage.setItem('lastSelectedConversationId', String(conv.id));
                    // Le useEffect chargera automatiquement les messages
                    if (window.innerWidth < 768) setShowSidebar(false);
                  }}
                  className={`p-4 cursor-pointer hover:bg-white/10 relative group transition-all duration-200 animate-slide-up
                    ${isSelected ? 'bg-[#2563EB]/20 border-l-4 border-[#2563EB]' : 'border-l-4 border-transparent'}`}
                  style={{ animationDelay: `${index * 0.03}s` }}
                >
                  <div className="flex gap-3 items-center">
                    <div className={`w-12 h-12 bg-gradient-to-br from-[#2563EB] to-[#1e40af] rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 shadow-md transition-transform duration-200 group-hover:scale-110 overflow-hidden ${isSelected ? 'ring-2 ring-[#22D3EE] ring-offset-2 ring-offset-[#020617]' : ''}`}>
                      {conv.photoUrl ? (
                        <img
                          src={
                            conv.photoUrl.startsWith('/') 
                              ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${conv.photoUrl}`
                              : conv.photoUrl
                          }
                          alt={displayName}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            // Fallback: afficher l'initiale si l'image ne charge pas
                            e.target.style.display = 'none';
                            e.target.nextSibling.style.display = 'flex';
                          }}
                        />
                      ) : null}
                      <span style={{ display: conv.photoUrl ? 'none' : 'flex' }}>
                        {displayName.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-white font-medium truncate">{displayName}</span>
                          {/* Afficher le nombre de membres pour les groupes */}
                          {conv.typeConversationId === 1 && conv.memberCount && (
                            <span className="text-xs text-white/50 bg-white/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {conv.memberCount}
                            </span>
                          )}
                        </div>
                        {lastMessageTime && (
                          <span className="text-xs text-white/40 ml-2 flex-shrink-0">{lastMessageTime}</span>
                        )}
                      </div>
                      <p className="text-white/60 text-sm truncate">
                        {lastMessage}
                      </p>
                    </div>
                    {/* Bouton export sur hover */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportConversation(conv.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-2 hover:bg-white/10 rounded-lg transition-all duration-300 hover:scale-110 active:scale-95 hover:shadow-md"
                      title="Exporter cette conversation"
                    >
                      <Download className="text-white/60 w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            });
            })()
          )}
        </div>
      </div>

      {/* CHAT */}
      <div className="flex-1 flex flex-col">
        {selectedConversationId || newChatRecipientId ? (
          <>
            <div className="p-4 border-b border-white/10 flex justify-between items-center bg-black/20 backdrop-blur-sm">
              <button 
                className="md:hidden p-2 hover:bg-white/10 rounded-full transition-all duration-300 hover:scale-110 active:scale-95 hover:shadow-md" 
                onClick={() => setShowSidebar(true)}
              >
                <Menu className="text-white w-5 h-5" />
              </button>
              <button
                onClick={() => {
                  if (selectedConversation) {
                    // Charger la photo de profil de la conversation
                    if (selectedConversation.photoUrl) {
                      const photoUrl = selectedConversation.photoUrl.startsWith('/') 
                        ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${selectedConversation.photoUrl}`
                        : selectedConversation.photoUrl;
                      setConversationProfilePhotoPreview(photoUrl);
                    } else {
                      setConversationProfilePhotoPreview(null);
                    }
                    setShowConversationProfileModal(true);
                  }
                }}
                className="flex-1 flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer"
              >
                {/* Photo de profil dans le header */}
                {selectedConversation && (
                  <div className="w-10 h-10 bg-gradient-to-br from-[#2563EB] to-[#1e40af] rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 overflow-hidden">
                    {selectedConversation.photoUrl ? (
                      <img
                        key={selectedConversation.photoUrl} // Force re-render si photoUrl change
                        src={
                          selectedConversation.photoUrl.startsWith('/') 
                            ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${selectedConversation.photoUrl}`
                            : selectedConversation.photoUrl.startsWith('http://') || selectedConversation.photoUrl.startsWith('https://')
                            ? selectedConversation.photoUrl
                            : `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${selectedConversation.photoUrl}`
                        }
                        alt={getDisplayName(selectedConversation)}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          console.warn('⚠️ Erreur chargement photo conversation:', selectedConversation.photoUrl);
                          e.target.style.display = 'none';
                          if (e.target.nextSibling) {
                            e.target.nextSibling.style.display = 'flex';
                          }
                        }}
                      />
                    ) : null}
                    <span style={{ display: selectedConversation.photoUrl ? 'none' : 'flex' }}>
                      {getDisplayName(selectedConversation).charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2">
                    <h2 className="text-white font-semibold text-lg animate-fade-in">
                      {selectedConversation ? getDisplayName(selectedConversation) : (newChatRecipientId ? getSelectedUserName() : 'Conversation')}
                    </h2>
                    {/* Header Status - Badge "En ligne" */}
                    {selectedConversation && selectedConversation.typeConversationId === 2 && (
                      <span className="flex items-center gap-1.5 px-2 py-0.5 bg-[#22D3EE]/10 text-[#22D3EE] text-xs font-medium rounded-full border border-[#22D3EE]/20">
                        <div className="w-1.5 h-1.5 bg-[#22D3EE] rounded-full animate-pulse"></div>
                        En ligne
                      </span>
                    )}
                  </div>
                  {/* Afficher les infos du groupe dans le header */}
                  {selectedConversation && selectedConversation.typeConversationId === 1 && (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        loadGroupMembers(selectedConversationId);
                        setShowGroupMembersModal(true);
                      }}
                      className="mt-1 text-xs text-white/60 hover:text-white/80 flex items-center gap-1 transition cursor-pointer"
                    >
                      <Users className="w-3 h-3" />
                      {selectedConversation.memberCount || 0} membre{selectedConversation.memberCount !== 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto" id="messages-container">
              <div className="flex justify-center items-start min-h-full w-full">
                <div className="w-full max-w-4xl px-4 py-4 space-y-3">
                  {newChatRecipientId && !selectedConversationId ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center text-white/60 animate-fade-in">
                        <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-[#2563EB]/20 to-[#1e40af]/20 rounded-full flex items-center justify-center">
                          <Users className="w-8 h-8 opacity-60" />
                        </div>
                        <p className="mb-2 text-lg font-medium">Nouvelle conversation</p>
                        <p className="text-sm text-white/40">Écrivez votre premier message pour commencer</p>
                      </div>
                    </div>
                  ) : loadingMessages ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center text-white/60 animate-pulse">
                        <div className="inline-block w-8 h-8 border-2 border-white/30 border-t-white rounded-full animate-spin mb-3"></div>
                        <p className="text-sm">Chargement des messages...</p>
                      </div>
                    </div>
                  ) : messages.length === 0 ? (
                    // Si aucun message n'est visible, toujours afficher "Aucun message"
                    // même si lastMessageContent existe (car il peut être supprimé)
                    <div className="text-center text-white/60 py-12 animate-fade-in">
                      <div className="w-16 h-16 mx-auto mb-4 bg-white/5 rounded-full flex items-center justify-center">
                        <MessageSquare className="w-8 h-8 opacity-40" />
                      </div>
                      <p>Aucun message</p>
                    </div>
                  ) : (
                    <>
                      {/* Typing Indicator - TODO: Implement typing state */}
                      {false && (
                        <div className="flex justify-start mb-3 animate-fade-in">
                          <div className="px-4 py-2.5 bg-white/10 backdrop-blur-sm rounded-2xl rounded-bl-md border border-white/5 shadow-sm">
                            <div className="flex gap-1.5">
                              <div className="w-2 h-2 bg-white/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                              <div className="w-2 h-2 bg-white/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                              <div className="w-2 h-2 bg-white/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                          </div>
                        </div>
                      )}
                      {messages.length > 0 && (
                        <div className="text-xs text-white/30 text-center mb-2">
                          {messages.length} message{messages.length > 1 ? 's' : ''}
                        </div>
                      )}
                      {messages.map((msg, index) => {
                        const isSent = msg.createdBy === userId;
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isSent ? 'justify-end' : 'justify-start'} group animate-message-in`}
                            style={{ animationDelay: `${index * 0.05}s` }}
                          >
                            <div
                              className={`px-4 py-2.5 rounded-2xl max-w-md text-white relative shadow-lg transition-all duration-300 hover:shadow-xl
                                ${isSent 
                                  ? 'bg-[#2563EB] rounded-br-md shadow-[#2563EB]/20' 
                                  : 'bg-white/10 backdrop-blur-sm rounded-bl-md border border-white/5'
                                }`}
                            >
                              {/* Afficher l'image si présente */}
                              {msg.imgUrl && (
                                <div className="mb-2">
                                  <img 
                                    src={
                                      // Si c'est une URL (commence par / ou http), l'utiliser directement
                                      msg.imgUrl.startsWith('/') || msg.imgUrl.startsWith('http://') || msg.imgUrl.startsWith('https://')
                                        ? msg.imgUrl.startsWith('/')
                                          ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${msg.imgUrl}`
                                          : msg.imgUrl
                                        // Sinon, c'est du Base64 (pour compatibilité avec les anciennes données)
                                        : `data:image/jpeg;base64,${msg.imgUrl}`
                                    }
                                    alt="Message image" 
                                    className="max-w-full max-h-64 rounded-lg"
                                    onError={(e) => {
                                      // Fallback: essayer Base64 si l'URL a échoué
                                      if (msg.imgUrl && !msg.imgUrl.startsWith('data:') && 
                                          !msg.imgUrl.startsWith('/') && 
                                          !msg.imgUrl.startsWith('http://') && 
                                          !msg.imgUrl.startsWith('https://')) {
                                        e.target.src = `data:image/jpeg;base64,${msg.imgUrl}`;
                                      }
                                    }}
                                  />
                                </div>
                              )}
                              {/* Afficher le contenu texte si présent */}
                              {msg.content && (
                                <div className="text-sm leading-relaxed break-words">{msg.content}</div>
                              )}
                              <div className="flex items-center justify-end gap-2 mt-1.5">
                                <div className={`text-xs ${isSent ? 'opacity-70' : 'opacity-50'}`}>
                                  {formatTime(msg.createdAt)}
                                </div>
                                {/* Bouton supprimer pour les messages envoyés */}
                                {isSent && (
                                  <div className="relative">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setShowDeleteMenu(showDeleteMenu === msg.id ? null : msg.id);
                                      }}
                                      disabled={deletingMessageId === msg.id}
                                      className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-white/20 rounded-full transition-all duration-300 disabled:opacity-50 hover:scale-110 active:scale-95 hover:shadow-md"
                                      title="Options de suppression"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                    {/* Menu de suppression */}
                                    {showDeleteMenu === msg.id && (
                                      <div 
                                        className="absolute right-0 bottom-full mb-2 w-48 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-lg shadow-2xl z-50 overflow-hidden animate-slide-up"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <button
                                          onClick={() => handleDeleteMessageForMe(msg.id)}
                                          disabled={deletingMessageId === msg.id}
                                          className="w-full px-4 py-2.5 text-left text-sm text-white hover:bg-white/10 transition-all duration-300 flex items-center gap-2 disabled:opacity-50 hover:shadow-sm active:scale-[0.98]"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                          <span>Supprimer pour moi</span>
                                        </button>
                                        {/* Option "Supprimer pour tous" - uniquement pour admin dans groupes ou auteur */}
                                        {selectedConversation && (
                                          (selectedConversation.typeConversationId === 1 && isGroupAdmin) ||
                                          (selectedConversation.typeConversationId === 2)
                                        ) && (
                                          <button
                                            onClick={() => handleDeleteMessageForAll(msg.id)}
                                            disabled={deletingMessageId === msg.id}
                                            className="w-full px-4 py-2.5 text-left text-sm text-red-400 hover:bg-red-500/10 transition-all duration-300 flex items-center gap-2 disabled:opacity-50 hover:shadow-sm active:scale-[0.98]"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                            <span>Supprimer pour tous</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-white/10 bg-black/20 backdrop-blur-sm">
              {/* Aperçu de l'image sélectionnée */}
              {imagePreview && (
                <div className="mb-3 flex justify-center">
                  <div className="relative inline-block">
                    <img 
                      src={imagePreview} 
                      alt="Preview" 
                      className="max-w-xs max-h-48 rounded-lg border border-white/10"
                    />
                    <button
                      onClick={() => {
                        setSelectedImage(null);
                        setImagePreview(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="absolute top-2 right-2 p-1 bg-black/50 rounded-full hover:bg-black/70 transition-all duration-300 hover:scale-110 active:scale-95"
                    >
                      <X className="w-4 h-4 text-white" />
                    </button>
                  </div>
                </div>
              )}
              <div className="flex justify-center">
                <div className="w-full max-w-4xl flex gap-3 items-center">
                  {/* Bouton pour sélectionner une image */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        // Vérifier la taille (max 5MB)
                        if (file.size > 5 * 1024 * 1024) {
                          showToast('L\'image est trop grande (max 5MB)', 'error');
                          return;
                        }
                        setSelectedImage(file);
                        // Créer un aperçu
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setImagePreview(reader.result);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    className="hidden"
                    id="image-upload"
                  />
                  <label
                    htmlFor="image-upload"
                    className="p-3.5 bg-white/5 hover:bg-white/10 rounded-full text-white cursor-pointer transition-all duration-300 hover:scale-110 active:scale-95 hover:shadow-md"
                    title="Envoyer une image"
                  >
                    <ImageIcon className="w-5 h-5" />
                  </label>
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    className="flex-1 px-5 py-3 bg-white/5 text-white rounded-full border border-white/10 focus:border-[#2563EB]/50 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all duration-200 placeholder-white/40"
                    placeholder={
                      selectedConversationId || newChatRecipientId 
                        ? "Écrire un message..." 
                        : "Sélectionnez une conversation pour envoyer un message"
                    }
                    disabled={loadingMessages || (!selectedConversationId && !newChatRecipientId)}
                  />
                  <button
                    onClick={handleSend}
                    disabled={(!message.trim() && !selectedImage) || loadingMessages || uploadingImage || (!selectedConversationId && !newChatRecipientId)}
                    className="p-3.5 bg-[#2563EB] rounded-full text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#1d4ed8] transition-all duration-300 shadow-md hover:shadow-lg hover:shadow-[#2563EB]/30 hover:scale-110 active:scale-95 disabled:hover:scale-100 transform-gpu"
                  >
                    {uploadingImage ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : message || selectedImage ? (
                      <Send className="w-5 h-5" />
                    ) : (
                      <Mic className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center animate-fade-in">
            <div className="text-center text-white/60">
              <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-[#2563EB]/20 to-[#1e40af]/20 rounded-full flex items-center justify-center animate-pulse-glow">
                <Users className="w-10 h-10 opacity-60" />
              </div>
              <p className="text-lg font-medium mb-2">Sélectionnez une conversation</p>
              <p className="text-sm text-white/40">pour commencer à discuter</p>
            </div>
          </div>
        )}
      </div>

      {/* MODAL PROFIL */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => {
          setShowProfileModal(false);
          setProfileError(null);
        }}>
          <div className="bg-slate-900 rounded-xl p-6 w-full max-w-md border border-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-xl font-bold">Mon Profil</h2>
              <button 
                onClick={() => {
                  setShowProfileModal(false);
                  setProfileError(null);
                }} 
                className="text-white/60 hover:text-white transition"
                disabled={savingProfile}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {loadingProfile ? (
              <div className="text-center text-white/60 py-8">
                <p>Chargement du profil...</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Message d'erreur */}
                {profileError && (
                  <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-3 text-red-300 text-sm">
                    {profileError}
                  </div>
                )}
                
                {/* Photo de profil */}
                <div className="flex flex-col items-center mb-4">
                  <div className="relative">
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1e40af] flex items-center justify-center overflow-hidden border-4 border-white/20">
                      {profilePhotoPreview ? (
                        <img
                          src={profilePhotoPreview}
                          alt="Photo de profil"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-white text-2xl font-bold">
                          {(profileForm?.prenoms?.[0] || profileForm?.nom?.[0] || 'U').toUpperCase()}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => profilePhotoInputRef.current?.click()}
                      disabled={uploadingPhoto || savingProfile}
                      className="absolute bottom-0 right-0 w-8 h-8 bg-[#2563EB] rounded-full flex items-center justify-center hover:bg-[#1d4ed8] transition disabled:opacity-50 disabled:cursor-not-allowed border-2 border-slate-900"
                      title="Changer la photo"
                    >
                      <ImageIcon className="w-4 h-4 text-white" />
                    </button>
                  </div>
                  <input
                    ref={profilePhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePhotoSelect}
                    className="hidden"
                    disabled={uploadingPhoto || savingProfile}
                  />
                  {uploadingPhoto && (
                    <div className="mt-2 text-xs text-white/60 flex items-center gap-2">
                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      <span>Mise à jour de la photo...</span>
                    </div>
                  )}
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm mb-2">
                    Nom <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={profileForm.nom}
                    onChange={(e) => {
                      setProfileForm({...profileForm, nom: e.target.value});
                      setProfileError(null); // Effacer l'erreur quand l'utilisateur tape
                    }}
                    className="w-full px-4 py-2 bg-white/5 text-white rounded-lg border border-white/10 focus:border-[#2563EB] focus:outline-none disabled:opacity-50"
                    placeholder="Votre nom"
                    disabled={savingProfile}
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm mb-2">
                    Prénoms <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={profileForm.prenoms}
                    onChange={(e) => {
                      setProfileForm({...profileForm, prenoms: e.target.value});
                      setProfileError(null);
                    }}
                    className="w-full px-4 py-2 bg-white/5 text-white rounded-lg border border-white/10 focus:border-[#2563EB] focus:outline-none disabled:opacity-50"
                    placeholder="Vos prénoms"
                    disabled={savingProfile}
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm mb-2">
                    Email <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => {
                      setProfileForm({...profileForm, email: e.target.value});
                      setProfileError(null);
                    }}
                    className="w-full px-4 py-2 bg-white/5 text-white rounded-lg border border-white/10 focus:border-[#2563EB] focus:outline-none disabled:opacity-50"
                    placeholder="votre@email.com"
                    disabled={savingProfile}
                    required
                  />
                </div>
                
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => {
                      setShowProfileModal(false);
                      setProfileError(null);
                    }}
                    className="flex-1 px-4 py-2 bg-white/5 text-white rounded-lg hover:bg-white/10 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98] hover:shadow-sm"
                    disabled={savingProfile}
                  >
                    Annuler
                  </button>
                  <button
                    onClick={handleSaveProfile}
                    disabled={savingProfile || loadingProfile}
                    className="flex-1 px-4 py-2 bg-[#2563EB] text-white rounded-lg hover:bg-[#1d4ed8] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] hover:shadow-lg hover:shadow-[#2563EB]/30 transform-gpu"
                  >
                    {savingProfile ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>Enregistrement...</span>
                      </>
                    ) : (
                      'Enregistrer'
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL PROFIL CONVERSATION */}
      {showConversationProfileModal && selectedConversation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => {
          setShowConversationProfileModal(false);
          setProfileError(null);
        }}>
          <div className="bg-slate-900 rounded-xl p-6 w-full max-w-md border border-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-xl font-bold">
                {selectedConversation.typeConversationId === 1 ? 'Profil du groupe' : 'Profil de la conversation'}
              </h2>
              <button 
                onClick={() => {
                  setShowConversationProfileModal(false);
                  setProfileError(null);
                }} 
                className="text-white/60 hover:text-white transition"
                disabled={uploadingConversationPhoto}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              {/* Message d'erreur */}
              {profileError && (
                <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-3 text-red-300 text-sm">
                  {profileError}
                </div>
              )}
              
              {/* Photo de profil */}
              <div className="flex flex-col items-center mb-4">
                <div className="relative">
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1e40af] flex items-center justify-center overflow-hidden border-4 border-white/20">
                    {conversationProfilePhotoPreview ? (
                      <img
                        src={conversationProfilePhotoPreview}
                        alt="Photo de profil"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-white text-2xl font-bold">
                        {selectedConversation.titre?.[0]?.toUpperCase() || 'C'}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => conversationProfilePhotoInputRef.current?.click()}
                    disabled={uploadingConversationPhoto}
                    className="absolute bottom-0 right-0 w-8 h-8 bg-[#2563EB] rounded-full flex items-center justify-center hover:bg-[#1d4ed8] transition disabled:opacity-50 disabled:cursor-not-allowed border-2 border-slate-900"
                    title="Changer la photo"
                  >
                    <ImageIcon className="w-4 h-4 text-white" />
                  </button>
                </div>
                <input
                  ref={conversationProfilePhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;

                    // Vérifier que c'est une image
                    if (!file.type.startsWith('image/')) {
                      setProfileError('Veuillez sélectionner un fichier image');
                      return;
                    }

                    // Vérifier la taille (max 5MB)
                    if (file.size > 5 * 1024 * 1024) {
                      setProfileError('L\'image ne doit pas dépasser 5MB');
                      return;
                    }

                    setUploadingConversationPhoto(true);
                    setProfileError(null);

                    try {
                      // Redimensionner et compresser l'image avant l'upload
                      const resizedBase64 = await resizeImage(file, 800, 800, 0.85);
                      
                      // Afficher immédiatement la preview
                      setConversationProfilePhotoPreview(resizedBase64);

                      // Uploader automatiquement la photo (envoyer le Base64 complet avec data:image)
                      const response = await Conversation.uploadPhoto(selectedConversationId, resizedBase64);

                      if (response.hasError) {
                        const errorMessage = response.status?.message || 'Erreur lors de l\'upload de la photo';
                        setProfileError(errorMessage);
                        // Revenir à l'ancienne photo en cas d'erreur
                        if (selectedConversation.photoUrl) {
                          const oldPhotoUrl = selectedConversation.photoUrl.startsWith('/') 
                            ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${selectedConversation.photoUrl}`
                            : selectedConversation.photoUrl;
                          setConversationProfilePhotoPreview(oldPhotoUrl);
                        } else {
                          setConversationProfilePhotoPreview(null);
                        }
                        throw new Error(errorMessage);
                      }

                      // Mettre à jour la conversation dans la liste
                      if (response.items && response.items.length > 0) {
                        const updatedConversation = response.items[0];
                        console.log('📸 Conversation mise à jour:', updatedConversation);
                        console.log('📸 photoUrl dans la réponse:', updatedConversation.photoUrl);
                        
                        // Mettre à jour la liste des conversations avec toutes les propriétés, y compris photoUrl
                        setConversationsWithUsers(prev => {
                          const updated = prev.map(conv => {
                            if (conv.id === selectedConversationId) {
                              // Fusionner toutes les propriétés, en donnant la priorité à updatedConversation
                              const merged = { ...conv, ...updatedConversation };
                              console.log('📸 Conversation fusionnée:', merged);
                              console.log('📸 photoUrl après fusion:', merged.photoUrl);
                              return merged;
                            }
                            return conv;
                          });
                          return updated;
                        });
                        
                        // Mettre à jour la preview avec l'URL depuis le backend
                        if (updatedConversation.photoUrl) {
                          const photoUrl = updatedConversation.photoUrl.startsWith('/') 
                            ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}${updatedConversation.photoUrl}`
                            : updatedConversation.photoUrl;
                          setConversationProfilePhotoPreview(photoUrl);
                          console.log('📸 Preview photo mise à jour:', photoUrl);
                        } else {
                          console.warn('⚠️ photoUrl manquant dans la réponse du backend');
                        }
                        
                        // Recharger les conversations après un court délai pour synchroniser
                        setTimeout(async () => {
                          await loadConversations();
                        }, 500);
                      }

                      showToast('Photo de profil mise à jour avec succès', 'success');
                    } catch (err) {
                      console.error('❌ Erreur lors de l\'upload de la photo:', err);
                      setProfileError(err.message || 'Erreur lors de l\'upload de la photo');
                    } finally {
                      setUploadingConversationPhoto(false);
                    }
                  }}
                  className="hidden"
                  disabled={uploadingConversationPhoto}
                />
                {uploadingConversationPhoto && (
                  <div className="mt-2 text-xs text-white/60 flex items-center gap-2">
                    <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Mise à jour de la photo...</span>
                  </div>
                )}
              </div>

              {/* Informations de la conversation */}
              <div className="space-y-3">
                <div>
                  <label className="text-sm text-white/80 font-medium mb-2 block">
                    {selectedConversation.typeConversationId === 1 ? 'Nom du groupe' : 'Conversation avec'}
                  </label>
                  <div className="px-4 py-2 bg-white/5 text-white rounded-lg border border-white/10">
                    {selectedConversation.titre || (selectedConversation.typeConversationId === 2 ? selectedConversation.interlocutorName : 'Sans nom')}
                  </div>
                </div>

                {selectedConversation.typeConversationId === 1 && (
                  <>
                    <div>
                      <label className="text-sm text-white/80 font-medium mb-2 block">Nombre de membres</label>
                      <div className="px-4 py-2 bg-white/5 text-white rounded-lg border border-white/10">
                        {selectedConversation.memberCount || 0} membre{selectedConversation.memberCount !== 1 ? 's' : ''}
                      </div>
                    </div>
                    {selectedConversation.adminName && (
                      <div>
                        <label className="text-sm text-white/80 font-medium mb-2 block">Administrateur</label>
                        <div className="px-4 py-2 bg-white/5 text-white rounded-lg border border-white/10">
                          {selectedConversation.adminName}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* ACTIONS DU GROUPE - Boutons d'action uniquement pour les groupes */}
              {selectedConversation.typeConversationId === 1 && (
                <div className="mt-6 pt-6 border-t border-white/10 space-y-3">
                  {/* Bouton "Ajouter des membres" - visible uniquement pour l'admin */}
                  {isGroupAdmin && (
                    <button
                      onClick={() => {
                        setShowConversationProfileModal(false);
                        console.log('📤 Ouverture du modal d\'ajout de membres depuis le profil - conversationId:', selectedConversationId);
                        loadAvailableUsers(selectedConversationId); // Passer conversationId pour exclure les membres existants
                        setShowAddMemberModal(true);
                      }}
                      className="w-full px-4 py-3 bg-[#2563EB] text-white rounded-lg hover:bg-[#1d4ed8] transition-all duration-300 flex items-center justify-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98] hover:shadow-lg hover:shadow-[#2563EB]/30 transform-gpu"
                      disabled={uploadingConversationPhoto}
                    >
                      <Plus className="w-5 h-5" />
                      Ajouter des membres
                    </button>
                  )}

                  {/* Bouton "Quitter le groupe" - visible pour TOUS les membres (admin ou non)
                      L'admin peut aussi quitter (avec transfert automatique) */}
                  <button
                    onClick={() => {
                      setShowConversationProfileModal(false);
                      handleLeaveGroup();
                    }}
                    className="w-full px-4 py-3 bg-red-500/20 text-red-300 border border-red-500/50 rounded-lg hover:bg-red-500/30 transition-all duration-300 flex items-center justify-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98] hover:shadow-md hover:shadow-red-500/20 transform-gpu"
                    disabled={uploadingConversationPhoto}
                  >
                    <X className="w-5 h-5" />
                    {isGroupAdmin ? 'Quitter le groupe (admin)' : 'Quitter le groupe'}
                  </button>
                </div>
              )}

              <div className="flex gap-3 pt-4 mt-4">
                <button
                  onClick={() => {
                    setShowConversationProfileModal(false);
                    setProfileError(null);
                  }}
                  className="flex-1 px-4 py-2 bg-white/5 text-white rounded-lg hover:bg-white/10 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={uploadingConversationPhoto}
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARAMÈTRES */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            className="bg-slate-900 rounded-xl p-6 w-full max-w-md border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-xl font-bold">Paramètres</h2>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="text-white/60 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Thème */}
              <div>
                <h3 className="text-white/80 text-sm font-semibold mb-2">Thème</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateSettings({ theme: 'light' })}
                    className={`flex-1 px-3 py-2 rounded-lg border text-sm ${
                      settings.theme === 'light'
                        ? 'bg-white text-slate-900 border-white'
                        : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    Clair
                  </button>
                  <button
                    onClick={() => updateSettings({ theme: 'dark' })}
                    className={`flex-1 px-3 py-2 rounded-lg border text-sm ${
                      settings.theme === 'dark'
                        ? 'bg-white text-slate-900 border-white'
                        : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    Sombre
                  </button>
                </div>
              </div>

              {/* Notifications */}
              <div>
                <h3 className="text-white/80 text-sm font-semibold mb-2">Notifications</h3>
                <label className="flex items-center gap-3 cursor-pointer">
                  <div
                    className={`w-10 h-5 rounded-full flex items-center px-1 transition ${
                      settings.notificationsEnabled ? 'bg-green-500' : 'bg-white/20'
                    }`}
                    onClick={() =>
                      updateSettings({ notificationsEnabled: !settings.notificationsEnabled })
                    }
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transform transition ${
                        settings.notificationsEnabled ? 'translate-x-4' : ''
                      }`}
                    />
                  </div>
                  <span className="text-white/80 text-sm">
                    Activer les sons / notifications (frontend)
                  </span>
                </label>
              </div>

              <div className="pt-2 text-xs text-white/40">
                Ces paramètres sont enregistrés dans ce navigateur pour votre compte.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NOUVEAU GROUPE */}
      {showNewGroupModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNewGroupModal(false)}>
          <div className="bg-slate-900 rounded-xl p-6 w-full max-w-md border border-white/10 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-xl font-bold">Nouveau Groupe</h2>
              <button onClick={() => setShowNewGroupModal(false)} className="text-white/60 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-white/80 text-sm mb-2">Titre du groupe *</label>
                <input
                  type="text"
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-white/5 text-white rounded-lg border border-white/10 focus:border-[#2563EB] focus:outline-none"
                  placeholder="Nom du groupe"
                />
              </div>
              
              <div>
                <label className="block text-white/80 text-sm mb-2">Sélectionner les membres *</label>
                <div className="max-h-64 overflow-y-auto space-y-2 border border-white/10 rounded-lg p-2">
                  {loadingUsers ? (
                    <div className="text-white/60 text-center py-4">Chargement...</div>
                  ) : availableUsers.length === 0 ? (
                    <div className="text-white/60 text-center py-4">Aucun utilisateur disponible</div>
                  ) : (
                    availableUsers.map((user) => {
                      const isSelected = selectedGroupMembers.includes(user.id);
                      const userName = `${user.prenoms || ''} ${user.nom || ''}`.trim() || user.email;
                      
                      return (
                        <div
                          key={user.id}
                          onClick={() => toggleGroupMember(user.id)}
                          className={`p-3 rounded-lg cursor-pointer transition ${
                            isSelected 
                              ? 'bg-[#2563EB]/20 border border-[#2563EB]' 
                              : 'bg-white/5 border border-white/10 hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold ${
                              isSelected ? 'bg-[#2563EB]' : 'bg-white/20'
                            }`}>
                              {userName.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1">
                              <p className="text-white font-medium">{userName}</p>
                              <p className="text-white/60 text-xs">{user.email}</p>
                            </div>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-[#2563EB] flex items-center justify-center">
                                <span className="text-white text-xs">✓</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                {selectedGroupMembers.length > 0 && (
                  <p className="text-white/60 text-xs mt-2">
                    {selectedGroupMembers.length} membre(s) sélectionné(s)
                  </p>
                )}
              </div>
              
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    setShowNewGroupModal(false);
                    setGroupTitle('');
                    setSelectedGroupMembers([]);
                  }}
                  className="flex-1 px-4 py-2 bg-white/5 text-white rounded-lg hover:bg-white/10 transition"
                >
                  Annuler
                </button>
                <button
                  onClick={handleCreateGroup}
                  disabled={selectedGroupMembers.length === 0}
                  className="flex-1 px-4 py-2 bg-[#2563EB] text-white rounded-lg hover:bg-[#1d4ed8] transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Créer le groupe
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NOUVELLE CONVERSATION */}
      {showNewChatModal && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => {
            setShowNewChatModal(false);
            setSearchUserQuery('');
          }}
        >
          <div 
            className="bg-[#202C33] rounded-xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* HEADER */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-white">Nouvelle conversation</h2>
              <button
                onClick={() => {
                  setShowNewChatModal(false);
                  setSearchUserQuery('');
                }}
                className="p-2 hover:bg-white/10 rounded-full transition"
              >
                <X className="text-white w-5 h-5" />
              </button>
            </div>

            {/* RECHERCHE */}
            <div className="p-4 border-b border-white/10">
              <div className="relative">
                <Search className="absolute left-3 top-3 text-white/40 w-4 h-4" />
                <input
                  type="text"
                  value={searchUserQuery}
                  onChange={(e) => setSearchUserQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-white/5 text-white rounded-lg"
                  placeholder="Rechercher un utilisateur..."
                />
              </div>
            </div>

            {/* LISTE DES UTILISATEURS */}
            <div className="flex-1 overflow-y-auto p-2">
              {loadingUsers ? (
                <div className="text-center text-white/60 py-8">Chargement des utilisateurs...</div>
              ) : availableUsers.length === 0 ? (
                <div className="text-center text-white/60 py-8">Aucun utilisateur disponible</div>
              ) : (
                (() => {
                  // Filtrer les utilisateurs selon la recherche
                  const filteredUsers = availableUsers.filter(user => {
                    const query = searchUserQuery.toLowerCase();
                    const fullName = `${user.nom || ''} ${user.prenoms || ''} ${user.email || ''}`.toLowerCase();
                    return fullName.includes(query);
                  });

                  return filteredUsers.length === 0 ? (
                    <div className="text-center text-white/60 py-8">Aucun utilisateur trouvé</div>
                  ) : (
                    filteredUsers.map((user) => (
                      <button
                        key={user.id}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          console.log('👆 Clic sur utilisateur:', user.id, user.nom, user.prenoms);
                          handleSelectUser(user.id);
                        }}
                        className="w-full p-3 hover:bg-white/10 rounded-lg transition flex items-center gap-3 text-left"
                      >
                        <div className="w-10 h-10 bg-[#2563EB] rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
                          {(user.nom || user.prenoms || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-white font-medium truncate">
                            {user.prenoms} {user.nom}
                          </div>
                          <div className="text-white/60 text-sm truncate">
                            {user.email}
                          </div>
                        </div>
                      </button>
                    ))
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL MEMBRES DU GROUPE */}
      {showGroupMembersModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowGroupMembersModal(false)}
        >
          <div
            className="bg-slate-900 rounded-xl p-6 w-full max-w-md border border-white/10 max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-xl font-bold">Membres du groupe</h2>
              <button
                onClick={() => setShowGroupMembersModal(false)}
                className="text-white/60 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingMembers ? (
                <div className="text-center text-white/60 py-8">
                  <div className="inline-block w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin mb-2"></div>
                  <p className="text-sm">Chargement des membres...</p>
                </div>
              ) : groupMembers.length === 0 ? (
                <div className="text-center text-white/60 py-8">
                  <p className="mb-2">Aucun membre trouvé</p>
                  <p className="text-xs text-white/40">
                    Vérifiez la console pour plus de détails
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {groupMembers.map((member) => {
                    const isAdmin = selectedConversation && selectedConversation.adminId === member.userId;
                    // Utiliser userNom et userPrenoms du DTO (pas d'objet user)
                    const memberName = member.userPrenoms && member.userNom 
                      ? `${member.userPrenoms} ${member.userNom}`.trim()
                      : member.userPrenoms || member.userNom || `Utilisateur ${member.userId || ''}`;
                    
                    return (
                      <div
                        key={member.id}
                        className="p-3 hover:bg-white/10 rounded-lg transition flex items-center gap-3 group/item"
                      >
                        <div className="w-10 h-10 bg-[#2563EB] rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
                          {memberName.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-white font-medium truncate flex items-center gap-2">
                            {memberName}
                            {isAdmin && (
                              <span className="text-xs bg-[#2563EB]/20 text-[#22D3EE] px-2 py-0.5 rounded-full">
                                Admin
                              </span>
                            )}
                          </div>
                          {member.userId && (
                            <div className="text-white/60 text-sm truncate">
                              ID: {member.userId}
                            </div>
                          )}
                        </div>
                        {/* Bouton supprimer membre - visible uniquement pour l'admin et si ce n'est pas l'admin du groupe */}
                        {isGroupAdmin && !isAdmin && member.userId !== userId && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveMemberFromGroup(member.userId, memberName);
                            }}
                            className="opacity-0 group-hover/item:opacity-100 p-2 hover:bg-red-500/20 rounded-lg transition-all duration-200 hover:scale-110"
                            title="Supprimer ce membre du groupe"
                          >
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {isGroupAdmin && (
              <div className="mt-4 pt-4 border-t border-white/10">
                <button
                  onClick={() => {
                    setShowGroupMembersModal(false);
                    loadAvailableUsers(selectedConversationId); // Passer conversationId pour exclure les membres existants
                    setShowAddMemberModal(true);
                  }}
                  className="w-full px-4 py-2 bg-[#2563EB] text-white rounded-lg hover:bg-[#1d4ed8] transition flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter des membres
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL AJOUTER DES MEMBRES AU GROUPE */}
      {showAddMemberModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => {
            setShowAddMemberModal(false);
            setSelectedMembersToAdd([]);
            setSearchUserQuery('');
          }}
        >
          <div
            className="bg-slate-900 rounded-xl p-6 w-full max-w-md border border-white/10 max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-xl font-bold">Ajouter des membres</h2>
              <button
                onClick={() => {
                  setShowAddMemberModal(false);
                  setSelectedMembersToAdd([]);
                  setSearchUserQuery('');
                }}
                className="text-white/60 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 w-4 h-4" />
                <input
                  type="text"
                  value={searchUserQuery}
                  onChange={(e) => setSearchUserQuery(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 bg-white/5 text-white rounded-lg border border-white/10 placeholder-white/40 focus:outline-none focus:border-[#2563EB]/50 focus:ring-2 focus:ring-[#2563EB]/20 transition-all duration-200"
                  placeholder="Rechercher un utilisateur..."
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto mb-4">
              {loadingUsers ? (
                <div className="text-center text-white/60 py-8">
                  <div className="inline-block w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin mb-2"></div>
                  <p className="text-sm">Chargement des utilisateurs...</p>
                </div>
              ) : (() => {
                // Le backend retourne déjà les utilisateurs filtrés (excluant l'utilisateur connecté et les membres existants)
                // On ne fait que la recherche/filtrage par nom/email côté frontend (affichage uniquement)
                const filteredUsers = availableUsers.filter(user => {
                  if (!user) return false;
                  const searchLower = searchUserQuery.toLowerCase();
                  const name = `${user.prenoms || ''} ${user.nom || ''}`.trim().toLowerCase();
                  const email = (user.email || '').toLowerCase();
                  return name.includes(searchLower) || email.includes(searchLower);
                });

                return filteredUsers.length === 0 ? (
                  <div className="text-center text-white/60 py-8">Aucun utilisateur disponible</div>
                ) : (
                  filteredUsers.map((user) => {
                    const isSelected = selectedMembersToAdd.includes(user.id);
                    return (
                      <button
                        key={user.id}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedMembersToAdd(selectedMembersToAdd.filter(id => id !== user.id));
                          } else {
                            setSelectedMembersToAdd([...selectedMembersToAdd, user.id]);
                          }
                        }}
                        className={`w-full p-3 hover:bg-white/10 rounded-lg transition flex items-center gap-3 text-left mb-2 ${
                          isSelected ? 'bg-[#2563EB]/20 border border-[#2563EB]/50' : ''
                        }`}
                      >
                        <div className="w-10 h-10 bg-[#2563EB] rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
                          {(user.nom || user.prenoms || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-white font-medium truncate">
                            {user.prenoms} {user.nom}
                          </div>
                          <div className="text-white/60 text-sm truncate">
                            {user.email}
                          </div>
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 bg-[#2563EB] rounded-full flex items-center justify-center flex-shrink-0">
                            <X className="w-3 h-3 text-white" />
                          </div>
                        )}
                      </button>
                    );
                  })
                );
              })()}
            </div>

            <div className="flex gap-3 pt-4 border-t border-white/10">
              <button
                onClick={() => {
                  setShowAddMemberModal(false);
                  setSelectedMembersToAdd([]);
                  setSearchUserQuery('');
                }}
                className="flex-1 px-4 py-2 bg-white/5 text-white rounded-lg hover:bg-white/10 transition"
              >
                Annuler
              </button>
              <button
                onClick={handleAddMembersToGroup}
                disabled={selectedMembersToAdd.length === 0}
                className="flex-1 px-4 py-2 bg-[#2563EB] text-white rounded-lg hover:bg-[#1d4ed8] transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                Ajouter ({selectedMembersToAdd.length})
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </>
  );
}

/* ---------- MENU ITEM ---------- */
function MenuItem({ icon, label, danger, onClick, className }) {
  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      alert(label);
    }
  };
  
  return (
    <button
      onClick={handleClick}
      className={`w-full px-4 py-3 flex items-center gap-3 text-sm transition ${
        danger
          ? 'text-red-400 hover:bg-red-500/10'
          : 'text-white hover:bg-white/10'
      } ${className || ''}`}
    >
      {icon}
      {label}
    </button>
  );
}
