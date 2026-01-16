import React, { useState } from 'react';
import { Mail, User, LogIn } from 'lucide-react';
import { CreateUser } from '../api/user.api';
import { useAuth } from '../contexts/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Normaliser l'email (minuscules, trim)
      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedEmail || !nom.trim() || !prenom.trim()) {
        setError('Veuillez remplir tous les champs');
        setLoading(false);
        return;
      }

      console.log('🔍 Recherche de l\'utilisateur avec email:', normalizedEmail);

      // ÉTAPE 1: Vérifier si l'utilisateur existe déjà par email (insensible à la casse)
      let existingUser = null;
      try {
        const searchResponse = await CreateUser.findByEmail(normalizedEmail);
        console.log('📦 Réponse recherche utilisateur:', searchResponse);

        // Vérifier si un utilisateur a été trouvé
        if (searchResponse.items && searchResponse.items.length > 0) {
          // Prendre le premier utilisateur trouvé (le plus ancien en cas de doublons)
          existingUser = searchResponse.items[0];
          console.log('✅ Utilisateur existant trouvé:', existingUser);
        } else {
          console.log('ℹ️ Aucun utilisateur trouvé avec cet email');
        }
      } catch (searchErr) {
        // Si erreur lors de la recherche, on continue quand même (peut être une erreur réseau)
        console.warn('⚠️ Erreur lors de la recherche utilisateur:', searchErr);
      }

      let userId = null;
      let userData = null;

      if (existingUser) {
        // ÉTAPE 2a: Utilisateur existe → le connecter directement
        userId = existingUser.id;
        userData = existingUser;
        console.log('✅ Utilisateur existant connecté avec ID:', userId);

        // Sauvegarder dans localStorage
        saveUserToLocalStorage(userData);
      } else {
        // ÉTAPE 2b: Utilisateur n'existe pas → le créer
        console.log('📝 Création d\'un nouvel utilisateur...');
        
        const payload = {
          nom: nom.trim(),
          prenoms: prenom.trim(), 
          email: normalizedEmail,
        };

        const createResponse = await CreateUser.create(payload);
        console.log('📦 Réponse création utilisateur:', createResponse);

        // Vérifier si la création a réussi
        // Le backend retourne maintenant l'utilisateur existant au lieu d'une erreur si l'email existe
        if (createResponse.hasError) {
          throw new Error(createResponse.status?.message || 'Erreur lors de la création de l\'utilisateur');
        }

        // Extraire l'ID de l'utilisateur (créé ou existant)
        if (createResponse.items && createResponse.items.length > 0) {
          userId = createResponse.items[0].id;
          userData = createResponse.items[0];
          console.log('✅ Utilisateur créé/récupéré avec ID:', userId);
          
          // Sauvegarder dans localStorage
          saveUserToLocalStorage(userData);
        } else {
          throw new Error('Impossible de récupérer l\'ID de l\'utilisateur');
        }
      }

      if (!userId) {
        throw new Error('Impossible de récupérer l\'ID de l\'utilisateur');
      }

      // ÉTAPE 3: Connecter l'utilisateur
      login(userId);
      console.log('✅ Utilisateur connecté avec ID:', userId);

    } catch (err) {
      console.error('❌ Erreur:', err);
      setError(err.message || 'Erreur serveur');
    } finally {
      setLoading(false);
    }
  };

  // Fonction pour sauvegarder l'utilisateur dans localStorage
  const saveUserToLocalStorage = (userData) => {
    try {
      // Récupérer la liste actuelle des utilisateurs
      const storedUsers = localStorage.getItem('users');
      let users = storedUsers ? JSON.parse(storedUsers) : [];

      // Vérifier si l'utilisateur existe déjà dans la liste
      const userIndex = users.findIndex(u => u.id === userData.id);
      
      if (userIndex >= 0) {
        // Mettre à jour l'utilisateur existant
        users[userIndex] = userData;
      } else {
        // Ajouter le nouvel utilisateur
        users.push(userData);
      }

      // Sauvegarder la liste mise à jour
      localStorage.setItem('users', JSON.stringify(users));
      console.log('💾 Utilisateur sauvegardé dans localStorage');
    } catch (err) {
      console.warn('⚠️ Erreur lors de la sauvegarde dans localStorage:', err);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#020617] px-4 animate-fade-in">
      <div className="w-full max-w-md bg-white/5 backdrop-blur-xl rounded-2xl shadow-lg border border-white/10 p-8 animate-slide-up">
        {/* HEADER */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1e40af] flex items-center justify-center shadow-md animate-pulse-glow">
            <LogIn className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">
            Communication Intelligente
          </h1>
          <p className="text-sm text-white/60">
            Connectez-vous pour continuer. Accès sécurisé à votre compte.

          </p>
        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-4 text-sm text-red-300 bg-red-500/20 border border-red-500/50 px-4 py-3 rounded-lg animate-slide-up">
            {error}
          </div>
        )}

        {/* FORM */}
        <form onSubmit={handleSubmit} className="space-y-5 animate-fade-in">

          {/* EMAIL */}
          <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
            <label className="text-sm text-white/80 font-medium mb-2 block">Email</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 w-5 h-5 transition-colors duration-200" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/40 focus:outline-none focus:border-[#2563EB]/50 focus:ring-2 focus:ring-[#2563EB]/20 transition-all duration-200"
                placeholder="exemple@email.com"
              />
            </div>
          </div>

          {/* NOM */}
          <div className="animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <label className="text-sm text-white/80 font-medium mb-2 block">Nom</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 w-5 h-5 transition-colors duration-200" />
              <input
                type="text"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/40 focus:outline-none focus:border-[#2563EB]/50 focus:ring-2 focus:ring-[#2563EB]/20 transition-all duration-200"
                placeholder="Votre nom"
              />
            </div>
          </div>

          {/* PRENOM */}
          <div className="animate-slide-up" style={{ animationDelay: '0.3s' }}>
            <label className="text-sm text-white/80 font-medium mb-2 block">Prénom</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 w-5 h-5 transition-colors duration-200" />
              <input
                type="text"
                required
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/40 focus:outline-none focus:border-[#2563EB]/50 focus:ring-2 focus:ring-[#2563EB]/20 transition-all duration-200"
                placeholder="Votre prénom"
              />
            </div>
          </div>

          {/* BUTTON */}
          <div className="animate-slide-up" style={{ animationDelay: '0.4s' }}>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 mt-6 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1d4ed8] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg hover:shadow-[#2563EB]/30 hover:scale-[1.02] active:scale-[0.98] disabled:hover:scale-100 flex items-center justify-center gap-2 relative overflow-hidden group transform-gpu"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Connexion...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  <span>Se connecter</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* FOOTER */}
    

      </div>
    </div>
  );
}
