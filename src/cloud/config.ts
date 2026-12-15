// Configuração pública do projeto Firebase (não é segredo: quem protege os dados são
// as regras do Firestore em firestore.rules). Com null, o jogo esconde o login e
// continua salvando só no navegador.
import type { FirebaseOptions } from 'firebase/app';

export const FIREBASE_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyBHj8U2tFfqERGMrj_Db57qunQgKbL0LNU',
  authDomain: 'relicario-b4d0b.firebaseapp.com',
  projectId: 'relicario-b4d0b',
  storageBucket: 'relicario-b4d0b.firebasestorage.app',
  messagingSenderId: '118609982642',
  appId: '1:118609982642:web:4a50800476b38bb80a85ab',
};
