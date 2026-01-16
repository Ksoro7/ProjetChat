import ChatApp from './pages/ChatApp.jsx'
import LoginPage from './pages/LoginPage.jsx'
import { AuthProvider, useAuth } from './contexts/AuthContext'

// Composant interne qui utilise useAuth
function AppContent() {
  const { isAuthenticated, userId } = useAuth();

  // Si l'utilisateur est authentifié ET a un userId valide
  if (isAuthenticated && userId) {
    return <ChatApp />;
  }

  // Sinon, afficher la page de connexion
  return <LoginPage />;
}

// Composant principal avec AuthProvider
function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App
