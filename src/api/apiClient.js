const baseUrl = import.meta.env.VITE_API_URL;

export const apiFetch = async (endpoint, options = {}) => {
  if (!baseUrl) {
    const errorMsg = 'VITE_API_URL est undefined. Veuillez créer un fichier .env avec VITE_API_URL=http://localhost:8080';
    console.error('❌', errorMsg);
    throw new Error(errorMsg);
  }
  
  console.log('🌐 API Call:', `${baseUrl}/${endpoint}`, options.method || 'GET');

  const response = await fetch(`${baseUrl}/${endpoint}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : null,
  });

  // Le backend retourne toujours du JSON, même en cas d'erreur
  const data = await response.json();

  // Vérifier le status HTTP d'abord
  if (!response.ok) {
    const errorMessage = data?.status?.message || `Erreur HTTP ${response.status}`;
    console.error('❌ API HTTP error:', errorMessage, data);
    throw new Error(errorMessage);
  }

  // Vérifier si la réponse contient une erreur métier
  // Note: DATA_EMPTY (code 903) n'est pas une erreur, c'est juste qu'il n'y a pas de données
  if (data.status && data.status.code) {
    const statusCode = data.status.code.toString();
    
    // Code 903 = DATA_EMPTY : ce n'est pas une erreur, juste une liste vide
    if (statusCode === '903' || statusCode.includes('DATA_EMPTY')) {
      console.log('ℹ️ No data found (DATA_EMPTY - code 903), returning empty response');
      // Normaliser : garantir que items existe toujours
      return { 
        ...data, 
        items: Array.isArray(data.items) ? data.items : [], 
        hasError: false 
      };
    }
  }
  
  // Si hasError = true, c'est une vraie erreur
  if (data.hasError === true) {
    const errorMessage = data?.status?.message || `Erreur ${data?.status?.code || 'inconnue'}`;
    console.error('❌ API error:', errorMessage, data);
    throw new Error(errorMessage);
  }

  // ✅ NORMALISATION : Garantir que items existe toujours (même si vide)
  // Le backend retourne 'items' dans Response<T>, mais parfois il peut être undefined
  // On normalise pour éviter les erreurs "Cannot read property 'length' of undefined"
  return {
    ...data,
    items: Array.isArray(data.items) ? data.items : (Array.isArray(data.datas) ? data.datas : []),
  };
};
