import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '../api/apiClient';
import { UserSettings } from '../api/usersettings.api';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  // ✅ Charger userId depuis localStorage au démarrage pour persister la session
  // L'utilisateur reste connecté même après un refresh de page
  const [userId, setUserId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Settings utilisateur (frontend pour l'instant)
  const defaultSettings = {
    theme: 'dark',           // 'light' | 'dark' | 'system' (plus tard)
    notificationsEnabled: true,
  };
  const [settings, setSettings] = useState(defaultSettings);

  // ✅ Charger userId depuis localStorage au démarrage (persistance de session)
  useEffect(() => {
    const savedUserId = localStorage.getItem('currentUserId');
    if (savedUserId) {
      const userIdNumber = Number(savedUserId);
      if (!isNaN(userIdNumber) && userIdNumber > 0) {
        console.log('✅ Session restaurée depuis localStorage:', userIdNumber);
        setUserId(userIdNumber);
      } else {
        // userId invalide, nettoyer localStorage
        console.warn('⚠️ userId invalide dans localStorage, nettoyage...');
        localStorage.removeItem('currentUserId');
      }
    }
  }, []); // Exécuté une seule fois au montage du composant

  // Charger les settings depuis le backend quand userId change
  useEffect(() => {
    if (userId) {
      localStorage.setItem('currentUserId', userId.toString());
      // Charger les settings depuis le backend
      loadUserSettings(userId);
    } else {
      localStorage.removeItem('currentUserId');
      setCurrentUser(null); // Réinitialiser le profil lors de la déconnexion
      setSettings(defaultSettings);
    }
  }, [userId]);

  /**
   * Charge les settings utilisateur depuis le backend
   * @param {number} userIdToLoad - ID de l'utilisateur
   */
  const loadUserSettings = async (userIdToLoad) => {
    if (!userIdToLoad) return;

    try {
      const response = await UserSettings.getByUserId(userIdToLoad);
      
      if (response.hasError === true) {
        console.error('❌ Erreur lors du chargement des settings:', response.status);
        // Fallback sur localStorage si erreur backend
        loadSettingsFromLocalStorage(userIdToLoad);
        return;
      }

      if (response.items && response.items.length > 0) {
        const backendSettings = response.items[0];
        const loadedSettings = {
          theme: backendSettings.theme || defaultSettings.theme,
          notificationsEnabled: backendSettings.notificationsEnabled !== undefined 
            ? backendSettings.notificationsEnabled 
            : defaultSettings.notificationsEnabled,
        };
        setSettings(loadedSettings);
        
        // Synchroniser avec localStorage comme cache
        try {
          localStorage.setItem(`chat_settings_${userIdToLoad}`, JSON.stringify(loadedSettings));
        } catch (e) {
          console.error('❌ Erreur lors de la sauvegarde dans localStorage:', e);
        }
      } else {
        // Pas de settings dans le backend, utiliser les valeurs par défaut
        setSettings(defaultSettings);
      }
    } catch (err) {
      console.error('❌ Erreur lors du chargement des settings depuis le backend:', err);
      // Fallback sur localStorage en cas d'erreur
      loadSettingsFromLocalStorage(userIdToLoad);
    }
  };

  /**
   * Charge les settings depuis localStorage (fallback)
   * @param {number} userIdToLoad - ID de l'utilisateur
   */
  const loadSettingsFromLocalStorage = (userIdToLoad) => {
    try {
      const raw = localStorage.getItem(`chat_settings_${userIdToLoad}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        setSettings({
          ...defaultSettings,
          ...parsed,
        });
      } else {
        setSettings(defaultSettings);
      }
    } catch (e) {
      console.error('❌ Erreur lors du chargement des settings depuis localStorage:', e);
      setSettings(defaultSettings);
    }
  };

  // Appliquer le thème sélectionné sur le document
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;

    if (!root || !body) return;

    // Nettoyer les anciennes classes
    body.classList.remove('theme-light', 'theme-dark');

    const theme = settings.theme || 'dark';

    if (theme === 'light') {
      body.classList.add('theme-light');
    } else if (theme === 'dark') {
      body.classList.add('theme-dark');
    } else {
      // 'system' ou autre : on peut suivre la préférence système plus tard
      body.classList.add('theme-dark');
    }
  }, [settings.theme]);

  /**
   * Charge le profil complet de l'utilisateur depuis le backend
   * @param {number} userIdToLoad - ID de l'utilisateur à charger (par défaut: userId actuel)
   * @returns {Promise<Object|null>} Les données de l'utilisateur ou null en cas d'erreur
   */
  const loadUserProfile = async (userIdToLoad = null) => {
    const targetUserId = userIdToLoad || userId;
    if (!targetUserId) {
      console.warn('⚠️ loadUserProfile: Aucun userId fourni');
      return null;
    }

    if (loadingProfile) {
      console.log('⏳ loadUserProfile déjà en cours, skip');
      return currentUser;
    }

    try {
      setLoadingProfile(true);
      console.log('🔄 Chargement du profil utilisateur:', targetUserId);
      
      const request = {
        user: targetUserId,
        data: {
          idParam: {
            operator: "=",
            start: targetUserId
          },
          isDeletedParam: {
            operator: "=",
            start: false
          }
        }
      };
      
      const response = await apiFetch('user/getByCriteria', {
        method: 'POST',
        body: request,
      });
      
      if (response.hasError === true) {
        console.error('❌ Erreur lors du chargement du profil:', response.status);
        return null;
      }
      
      if (response.items && response.items.length > 0) {
        const user = response.items[0];
        setCurrentUser(user);
        console.log('✅ Profil utilisateur chargé:', user);
        return user;
      } else {
        console.warn('⚠️ Aucun utilisateur trouvé pour userId:', targetUserId);
        setCurrentUser(null);
        return null;
      }
    } catch (err) {
      console.error('❌ Erreur lors du chargement du profil:', err);
      setCurrentUser(null);
      return null;
    } finally {
      setLoadingProfile(false);
    }
  };

  /**
   * Met à jour le profil utilisateur dans le contexte après une modification
   * @param {Object} updatedUser - Les nouvelles données de l'utilisateur
   */
  const updateUserProfile = (updatedUser) => {
    if (updatedUser && updatedUser.id === userId) {
      setCurrentUser(updatedUser);
      console.log('✅ Profil utilisateur mis à jour dans le contexte');
    }
  };

  const login = (newUserId) => {
    // S'assurer que newUserId est un nombre
    const userIdNumber = Number(newUserId);
    console.log('🔐 Login - userId fourni:', newUserId, '(type:', typeof newUserId, ', converti:', userIdNumber, ')');
    if (isNaN(userIdNumber) || userIdNumber <= 0) {
      console.error('❌ Login - userId invalide:', newUserId);
      return;
    }
    setUserId(userIdNumber);
    // Le profil sera chargé explicitement si nécessaire (lazy loading)
  };

  const logout = () => {
    setUserId(null);
    setCurrentUser(null);
  };

  /**
   * Met à jour les settings utilisateur (synchronise avec le backend)
   * @param {Partial<typeof defaultSettings>} partialSettings
   */
  const updateSettings = async (partialSettings) => {
    // Mise à jour optimiste (UI réactive)
    setSettings((prev) => {
      const next = { ...prev, ...partialSettings };
      if (userId) {
        try {
          localStorage.setItem(`chat_settings_${userId}`, JSON.stringify(next));
        } catch (e) {
          console.error('❌ Erreur lors de la sauvegarde dans localStorage:', e);
        }
      }
      return next;
    });

    // Synchroniser avec le backend en arrière-plan
    if (userId) {
      try {
        const currentSettings = { ...settings, ...partialSettings };
        const settingsData = {
          userId: userId,
          theme: currentSettings.theme,
          notificationsEnabled: currentSettings.notificationsEnabled,
          language: currentSettings.language || 'fr',
        };

        const response = await UserSettings.update(settingsData, userId);
        
        if (response.hasError === true) {
          console.error('❌ Erreur lors de la sauvegarde des settings dans le backend:', response.status);
          // L'UI a déjà été mise à jour, on garde les changements locaux
        } else if (response.items && response.items.length > 0) {
          // Settings sauvegardés avec succès dans le backend
          console.log('✅ Settings sauvegardés dans le backend');
        }
      } catch (err) {
        console.error('❌ Erreur lors de la synchronisation des settings avec le backend:', err);
        // L'UI a déjà été mise à jour, on garde les changements locaux
      }
    }
  };

  const isAuthenticated = userId !== null;

  return (
    <AuthContext.Provider
      value={{
        userId,
        currentUser,
        login,
        logout,
        isAuthenticated,
        loadUserProfile,
        updateUserProfile,
        loadingProfile,
        settings,
        updateSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
